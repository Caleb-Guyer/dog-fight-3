const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { minify } = require('terser');
const CleanCSS = require('clean-css');

// These joint offsets are private to the pixel artist. Pose IDs and the public drawing API stay readable.
const spriteJoints = /^(?:(?:body|head|left|right|rear|fist)[XY]|(?:torso|head|fist|rear|leftFoot|rightFoot|charm)Turn|(?:front|rear)(?:Knee|Elbow)[XY]|shoulderY|kneeOut|tailLift|ear|tail|scarf|wind|follow|primed|itemAngles|openHands|openRange|claspRange|bothHands|behindHead|wholeY|tailAt|trackPaws)$/;
// Keep the standalone mode files available to cached pages; the current menu loads them with app.js.
const modes = ['fight-records.js', 'fight-school.js', 'arcade.js', 'dispatch-script.js'];
const scripts = ['controls.js', ...modes, 'fighters-art.js', 'arena-art.js', 'engine.js', 'render.js', 'app.js'];
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const site = path.resolve(args.find(arg => arg !== '--check') || path.join(__dirname, '..', 'docs'));
const output = path.join(site, 'runtime');

const revision = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

// The menu loads modes on demand. Pin their literal filenames at compile time,
// using the same content versions as the group and help pages. This also
// changes runtime/app.js when only an optional mode or service URL changed.
async function pinMenuFiles(source) {
  const file = /(['"])(\.\/)?([a-z][a-z0-9-]*\.(?:js|css))\1/g;
  const names = new Set(Array.from(source.matchAll(file), match => match[3]));
  if (!names.has('online.js')) throw Error('Missing Duel connection script in the menu');
  const versions = new Map(await Promise.all(Array.from(names, async name =>
    [name, revision(await fs.readFile(path.join(site, name)))])));
  return source.replace(file, (literal, quote, prefix, name) =>
    literal.slice(0, -1) + '?v=' + versions.get(name) + quote);
}

async function build() {
  const indexPath = path.join(site, 'index.html');
  const original = await fs.readFile(indexPath, 'utf8');
  let index = original;
  if (!checkOnly) await fs.mkdir(output, { recursive: true });

  const menuModules = [];
  for (const name of scripts) {
    let source = await fs.readFile(path.join(site, name), 'utf8');
    if (name === 'app.js') source = await fs.readFile(path.join(site, 'pack-sound.js'), 'utf8') + '\n' + await pinMenuFiles(source);
    if (name === 'engine.js') source += '\n' + await fs.readFile(path.join(site, 'roster.js'), 'utf8');
    // Exports use explicit property names. Preserve classes for replay type checks.
    const result = await minify(source, {
      compress: { defaults: false, booleans: true, sequences: true, join_vars: true,
        comparisons: true, evaluate: true, properties: true, computed_props: true, dead_code: true, unused: true, arrows: true,
        reduce_vars: true, collapse_vars: true, hoist_props: true },
      mangle: name === 'fighters-art.js' ? { properties: { regex: spriteJoints } } : true,
      keep_fnames: false,
      keep_classnames: true,
      format: { comments: /^!/ }
    });
    const compiled = result.code + '\n';
    const code = name === 'app.js' ? menuModules.join('') + compiled : compiled;
    if (modes.includes(name)) {
      menuModules.push(compiled);
    } else {
      const version = revision(code);
      const tag = new RegExp('src="\\./runtime/' + name.replace('.', '\\.') + '\\?v=[a-z0-9-]+"', 'g');
      if (Array.from(index.matchAll(tag)).length !== 1) throw Error('Expected one runtime script for ' + name);
      index = index.replace(tag, 'src="./runtime/' + name + '?v=' + version + '"');
    }

    const file = path.join(output, name);
    if (checkOnly) {
      const existing = await fs.readFile(file, 'utf8');
      if (existing.replace(/\r\n/g, '\n') !== code) throw Error('Rebuild runtime/' + name);
    } else {
      await fs.writeFile(file, code);
    }
  }
  // A single gzip dictionary serves the three startup stylesheets in cascade order.
  // Keep the bundle beside the source styles so relative font and image URLs still resolve.
  const styles = ['style.css', 'dispatch.css', 'screen.css'];
  const sources = await Promise.all(styles.map(name => fs.readFile(path.join(site, name), 'utf8')));
  const sheet = new CleanCSS({ level: 1, rebase: false, inline: ['none'] }).minify(sources.join('\n'));
  if (sheet.errors.length) throw Error(sheet.errors.join('\n'));
  const css = sheet.styles + '\n';
  const stylePath = path.join(site, 'game.css');
  const styleTag = /href="\.\/game\.css\?v=[a-z0-9-]+"/g;
  if (Array.from(index.matchAll(styleTag)).length !== 1) throw Error('Expected the startup stylesheet in index.html');
  const styleHash = revision(css);
  index = index.replace(styleTag, 'href="./game.css?v=' + styleHash + '"');
  if (checkOnly) {
    if ((await fs.readFile(stylePath, 'utf8')).replace(/\r\n/g, '\n') !== css) throw Error('Rebuild game.css');
  } else await fs.writeFile(stylePath, css);

  // Keep the first menu interactive during download without adding a blocking script request.
  const bootstrap = await fs.readFile(path.join(__dirname, 'home-bootstrap.js'), 'utf8');
  const inline = await minify(bootstrap);
  const marker = /<script id="home-bootstrap">[\s\S]*?<\/script>/g;
  if (Array.from(index.matchAll(marker)).length !== 1) throw Error('Expected one inline home bootstrap');
  index = index.replace(marker, () => '<script id="home-bootstrap">' + inline.code + '</script>');
  if (index !== original) {
    if (checkOnly) throw Error('Rebuild the script versions in index.html');
    await fs.writeFile(indexPath, index);
  }
  const packPath = path.join(site, 'pack.html');
  const pack = await fs.readFile(packPath, 'utf8');
  let versioned = pack;
  for (const match of pack.matchAll(/(?:src|href)="\.\/((?:runtime\/|pack[.-]|fight-records\.js|player-profiles\.js|score\.js|stage-music\.js|online\.js)[^"?]*)(?:\?v=[a-f0-9]+)?"/g)) {
    const bytes = await fs.readFile(path.join(site, match[1]));
    const hash = revision(bytes);
    versioned = versioned.replace(match[0], match[0].split('=')[0] + '="./' + match[1] + '?v=' + hash + '"');
  }
  if (versioned !== pack) {
    if (checkOnly) throw Error('Rebuild the asset versions in pack.html');
    await fs.writeFile(packPath, versioned);
  }

  const helpPath = path.join(site, 'help.html');
  const helpSource = await fs.readFile(helpPath, 'utf8');
  let help = helpSource;
  for (const match of helpSource.matchAll(/(?:src|href)="\.\/((?:runtime\/|help\.|save-desk\.)[^"?]*)(?:\?v=[a-f0-9]+)?"/g)) {
    const bytes = await fs.readFile(path.join(site, match[1]));
    const hash = revision(bytes);
    help = help.replace(match[0], match[0].split('=')[0] + '="./' + match[1] + '?v=' + hash + '"');
  }
  // Derive one shared label from the game, including the optional mode scripts.
  const pages = [[indexPath,index],[packPath,versioned],[helpPath,help]];
  const stamp = (html, id) => html.replace(/data-build="[^"]*"/g,'data-build="'+id+'"')
    .replace(/<span data-version>[^<]*</g,'<span data-version>'+id+'<');
  const digest = createHash('sha256');
  for(const [,html] of pages)digest.update(stamp(html,'').replace(/\r\n/g,'\n'));
  for(const name of (await fs.readdir(site)).sort()){
    if(/\.(?:js|css)$/.test(name))digest.update(name).update((await fs.readFile(path.join(site,name),'utf8')).replace(/\r\n/g,'\n'));
  }
  const label=digest.digest('hex').slice(0,8);
  for(const [file,body] of pages){
    const next=stamp(body,label);
    if(next===await fs.readFile(file,'utf8'))continue;
    if(checkOnly)throw Error('Rebuild '+path.basename(file));
    await fs.writeFile(file,next);
  }
}

build().catch(error => { console.error(error.message); process.exitCode = 1; });
