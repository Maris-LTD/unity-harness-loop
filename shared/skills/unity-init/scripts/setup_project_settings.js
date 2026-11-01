const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
let project = process.cwd();
let enableRunInBackground = true;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--project') project = args[++i];
  else if (args[i] === '--run-in-background') enableRunInBackground = true;
  else if (args[i] === '--no-run-in-background') enableRunInBackground = false;
  else {
    console.error('usage: setup_project_settings.js [--project dir] [--run-in-background] [--no-run-in-background]');
    process.exit(64);
  }
}

const settingsFile = path.join(project, 'ProjectSettings', 'ProjectSettings.asset');
if (!fs.existsSync(settingsFile)) {
  console.error(`missing ${settingsFile}; not a valid Unity project`);
  process.exit(1);
}

let content = fs.readFileSync(settingsFile, 'utf8');
let modified = false;

if (enableRunInBackground) {
  if (/runInBackground:\s*1\b/.test(content)) {
    console.log('PlayerSettings.runInBackground is already enabled (1)');
  } else if (/runInBackground:\s*0\b/.test(content)) {
    content = content.replace(/(runInBackground:\s*)0\b/, '$11');
    modified = true;
    console.log('PlayerSettings.runInBackground updated from 0 to 1');
  } else if (/PlayerSettings:/.test(content)) {
    content = content.replace(/(PlayerSettings:[^\n]*\n)/, '$1  runInBackground: 1\n');
    modified = true;
    console.log('PlayerSettings.runInBackground inserted as 1');
  } else {
    console.warn('Could not locate PlayerSettings in ProjectSettings.asset to set runInBackground');
  }
}

if (modified) {
  fs.writeFileSync(settingsFile, content, 'utf8');
  console.log('saved ProjectSettings/ProjectSettings.asset');
}

