const fs = require('fs');

function generateSummaryMarkdown(data) {
  const { mode = 'supervised', results = [], startTime, endTime } = data;
  
  const total = results.length;
  const completed = results.filter(r => /^(complete|passed|done)$/i.test(r.status)).length;
  const blocked = results.filter(r => /^blocked$/i.test(r.status)).length;
  const failed = results.filter(r => /^(failed|error)$/i.test(r.status)).length;
  const skipped = results.filter(r => /^skipped$/i.test(r.status)).length;

  const lines = [];
  lines.push('# Batch Execution Report');
  lines.push('');
  lines.push(`- **Mode:** \`${mode}\``);
  if (startTime) lines.push(`- **Started:** ${startTime}`);
  if (endTime) lines.push(`- **Finished:** ${endTime}`);
  lines.push(`- **Progress:** ${completed}/${total} Completed (${blocked} Blocked, ${failed} Failed, ${skipped} Skipped)`);
  lines.push('');

  lines.push('## 1. Story Statuses');
  lines.push('');
  lines.push('| Story ID | Type | Status | Summary | Evidence |');
  lines.push('|---|---|---|---|---|');
  for (const r of results) {
    const statusBadge = /^(complete|passed|done)$/i.test(r.status) ? '✅ Complete'
      : /^blocked$/i.test(r.status) ? '⚠️ Blocked'
      : /^skipped$/i.test(r.status) ? '⏭️ Skipped'
      : '❌ Failed';
    const summary = (r.summary || r.error || 'N/A').replace(/\|/g, '\\|');
    const evidence = (r.evidence || (r.testsPass ? 'EditMode Pass' : 'None')).replace(/\|/g, '\\|');
    lines.push(`| \`${r.storyId}\` | ${r.type || 'Logic'} | ${statusBadge} | ${summary} | ${evidence} |`);
  }
  lines.push('');

  // Extract Manual QA Checklist
  const manualChecks = [];
  for (const r of results) {
    if (Array.isArray(r.manualChecks) && r.manualChecks.length > 0) {
      for (const check of r.manualChecks) {
        manualChecks.push({ storyId: r.storyId, text: check });
      }
    }
  }

  lines.push('## 2. Manual QA Checklist (Kiểm thử thực tế trong Unity Editor)');
  if (manualChecks.length === 0) {
    lines.push('*(Không có yêu cầu test tay nào được ghi nhận)*');
  } else {
    lines.push('Trước khi release hoặc merge, hãy kiểm tra tay các mục sau:');
    for (const mc of manualChecks) {
      lines.push(`- [ ] **[\`${mc.storyId}\`]**: ${mc.text}`);
    }
  }
  lines.push('');

  // Extract Autonomous Decisions Log
  const autoDecisions = [];
  for (const r of results) {
    if (Array.isArray(r.autonomousDecisions) && r.autonomousDecisions.length > 0) {
      for (const dec of r.autonomousDecisions) {
        autoDecisions.push({ storyId: r.storyId, ...dec });
      }
    }
  }

  if (autoDecisions.length > 0) {
    lines.push('## 3. Autonomous Decisions Log (Các quyết định AI đã tự nghiên cứu & giải quyết)');
    lines.push('Các quyết định này được đưa ra tự động dựa trên Best Practice / Unity Documentation:');
    lines.push('');
    for (const d of autoDecisions) {
      lines.push(`### \`${d.storyId}\`: ${d.issue || 'Technical Decision'}`);
      lines.push(`- **Quyết định đã chọn:** ${d.decision}`);
      if (d.rationale) lines.push(`- **Lý do / Căn cứ:** ${d.rationale}`);
      if (d.reference) lines.push(`- **Nguồn tham khảo:** ${d.reference}`);
      lines.push('');
    }
  }

  // Extract touched files
  const filesSet = new Set();
  for (const r of results) {
    if (Array.isArray(r.filesChanged)) {
      for (const f of r.filesChanged) filesSet.add(f);
    }
  }
  if (filesSet.size > 0) {
    lines.push('## 4. Modified Files');
    for (const file of Array.from(filesSet).sort()) {
      lines.push(`- \`${file}\``);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function main() {
  const inputFile = process.argv[2];
  if (!inputFile) {
    console.error('usage: node summarize_batch.js <results.json>');
    process.exit(1);
  }

  const raw = fs.readFileSync(inputFile, 'utf8');
  const data = JSON.parse(raw);
  const markdown = generateSummaryMarkdown(data);
  console.log(markdown);
}

if (require.main === module) {
  main();
}

module.exports = {
  generateSummaryMarkdown,
};

