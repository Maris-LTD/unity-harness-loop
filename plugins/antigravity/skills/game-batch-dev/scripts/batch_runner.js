const fs = require('fs');
const path = require('path');

const STATUS_LINE = /^\s*>?\s*\*{0,2}Status\*{0,2}\s*:\s*\**\s*([A-Za-z][A-Za-z0-9 -]*)/m;
const DEPS_LINE = /^\s*>?\s*\*{0,2}(?:Dependencies|Depends on)\*{0,2}\s*:\s*(.*)$/mi;
const TYPE_LINE = /^\s*>?\s*\*{0,2}Type\*{0,2}\s*:\s*\**\s*([A-Za-z/ -]+)/m;

function parseArgs(argv) {
  let project = process.cwd();
  let epic = '';
  let sprint = '';
  let all = false;
  let listOnly = false;
  let mode = 'supervised'; // 'supervised' | 'safe-isolated' | 'autonomous-research'

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project') project = argv[++i];
    else if (argv[i] === '--epic') epic = argv[++i];
    else if (argv[i] === '--sprint') sprint = argv[++i];
    else if (argv[i] === '--all') all = true;
    else if (argv[i] === '--list-only') listOnly = true;
    else if (argv[i] === '--mode') mode = argv[++i];
  }
  return { project, epic, sprint, all, listOnly, mode };
}

function parseStoryFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const statusMatch = content.match(STATUS_LINE);
    const depsMatch = content.match(DEPS_LINE);
    const typeMatch = content.match(TYPE_LINE);

    const status = statusMatch ? statusMatch[1].trim() : 'Ready';
    const type = typeMatch ? typeMatch[1].trim() : 'Logic';
    
    const depsRaw = depsMatch ? depsMatch[1].trim() : '';
    const deps = depsRaw && !/^(none|-|n\/a)$/i.test(depsRaw)
      ? depsRaw.split(/[,;\s]+/).map(s => s.trim().replace(/^`|`$/g, '')).filter(Boolean)
      : [];

    const basename = path.basename(filePath, '.md');
    return {
      id: basename,
      file: filePath,
      status,
      type,
      dependencies: deps,
    };
  } catch {
    return null;
  }
}

function scanStories(projectRoot, epicFilter) {
  const epicsDir = path.join(projectRoot, 'Docs', 'production', 'epics');
  if (!fs.existsSync(epicsDir)) return [];

  const stories = [];
  const entries = fs.readdirSync(epicsDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (epicFilter && entry.name !== epicFilter) continue;

    const epicFolder = path.join(epicsDir, entry.name);
    const files = fs.readdirSync(epicFolder);
    for (const f of files) {
      if (/^story-\d+.*\.md$/.test(f)) {
        const parsed = parseStoryFile(path.join(epicFolder, f));
        if (parsed) {
          parsed.epic = entry.name;
          stories.push(parsed);
        }
      }
    }
  }
  return stories;
}

function resolveTopologicalOrder(stories) {
  const byId = new Map();
  // Map both full id (story-001-move) and prefix (story-001) for flexible matching
  for (const s of stories) {
    byId.set(s.id, s);
    const prefixMatch = s.id.match(/^(story-\d+)/i);
    if (prefixMatch) byId.set(prefixMatch[1].toLowerCase(), s);
  }

  const visited = new Set();
  const visiting = new Set();
  const result = [];

  function visit(story) {
    if (visited.has(story.id)) return;
    if (visiting.has(story.id)) {
      // Cycle detected, break cycle gracefully
      return;
    }
    visiting.add(story.id);

    for (const depId of story.dependencies) {
      const depKey = depId.toLowerCase();
      const depStory = byId.get(depKey) || byId.get((depKey.match(/^(story-\d+)/i) || [])[1]);
      if (depStory && depStory.id !== story.id) {
        visit(depStory);
      }
    }

    visiting.delete(story.id);
    visited.add(story.id);
    result.push(story);
  }

  for (const s of stories) {
    visit(s);
  }

  return result;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const rawStories = scanStories(opts.project, opts.epic);

  // Filter only stories that are not yet Complete
  const pendingStories = rawStories.filter(s => !/^complete$/i.test(s.status));
  const ordered = resolveTopologicalOrder(pendingStories);

  const output = {
    totalStories: rawStories.length,
    pendingCount: pendingStories.length,
    mode: opts.mode,
    epic: opts.epic || 'all',
    orderedStories: ordered.map(s => ({
      id: s.id,
      epic: s.epic,
      file: path.relative(opts.project, s.file).replace(/\\/g, '/'),
      status: s.status,
      type: s.type,
      dependencies: s.dependencies,
    })),
  };

  if (opts.listOnly) {
    console.log(JSON.stringify(output, null, 2));
  } else {
    console.log(JSON.stringify(output));
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  parseStoryFile,
  scanStories,
  resolveTopologicalOrder,
  parseArgs,
};

