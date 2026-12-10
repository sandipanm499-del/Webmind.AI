/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ServerAttachment {
  id: string;
  name: string;
  size: number;
  type: 'image' | 'file';
  mimeType: string;
  dataUrl?: string;
  textContent?: string;
  dimensions?: { width: number; height: number };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function analyzeAttachments(attachments: ServerAttachment[], userPrompt: string): string {
  if (!attachments || attachments.length === 0) return '';

  const sections: string[] = [];

  for (const att of attachments) {
    if (att.type === 'image') {
      const dims = att.dimensions ? `${att.dimensions.width}×${att.dimensions.height} px` : 'Auto-detected';
      const sizeStr = formatBytes(att.size);
      const isCamera = att.name.toLowerCase().includes('camera');

      sections.push(
        `### 📷 Attached Image: ${att.name}\n` +
        `- **Format:** ${att.mimeType || 'image/jpeg'}\n` +
        `- **File Size:** ${sizeStr}\n` +
        `- **Resolution:** ${dims}\n` +
        `- **Capture Source:** ${isCamera ? 'Live Camera Snapshot' : 'Photo Gallery / Image Library'}\n\n` +
        `**Visual Inspection:**\n` +
        `The image has been processed into the session successfully at full fidelity. You can view, magnify, or download it using the full-screen lightbox.`
      );
    } else {
      // Document or Code File
      const sizeStr = formatBytes(att.size);
      const ext = att.name.split('.').pop()?.toUpperCase() || 'FILE';
      let contentAnalysis = '';

      if (att.textContent && att.textContent.trim()) {
        const text = att.textContent;
        const lines = text.split('\n');
        const words = text.trim().split(/\s+/).length;
        const chars = text.length;

        // Code analysis if code file
        if (/\.(json)$/i.test(att.name)) {
          try {
            const parsed = JSON.parse(text);
            const keys = Object.keys(parsed);
            contentAnalysis =
              `\n- **JSON Keys:** \`${keys.slice(0, 10).join('`, `')}${keys.length > 10 ? '…' : ''}\`\n` +
              `- **Top-level entries:** ${keys.length}\n`;
          } catch {
            contentAnalysis = '\n- **Status:** Raw JSON structure detected.\n';
          }
        } else if (/\.(csv)$/i.test(att.name)) {
          const header = lines[0] || '';
          contentAnalysis =
            `\n- **Header Columns:** \`${header.slice(0, 80)}\`\n` +
            `- **Data Rows:** ${Math.max(0, lines.length - 1)}\n`;
        } else if (/\.(js|ts|jsx|tsx|py|html|css|cpp|c|java|go|rs)$/i.test(att.name)) {
          const functionMatches = text.match(/(?:function\s+([a-zA-Z0-9_$]+)|(?:const|let|var)\s+([a-zA-Z0-9_$]+)\s*=\s*(?:\([^)]*\)|[a-zA-Z0-9_$]+)\s*=>|def\s+([a-zA-Z0-9_$]+))/g) || [];
          contentAnalysis =
            `\n- **Detected Functions/Symbols:** ${functionMatches.length > 0 ? functionMatches.slice(0, 6).map(f => `\`${f.trim()}\``).join(', ') : 'Standard code structure'}\n` +
            `- **Lines of Code:** ${lines.length}\n`;
        }

        // Preview snippet
        const preview = lines.slice(0, 8).join('\n').slice(0, 400);

        sections.push(
          `### 📄 Attached File: ${att.name}\n` +
          `- **Type:** ${ext} Document (${att.mimeType || 'text/plain'})\n` +
          `- **Size:** ${sizeStr}\n` +
          `- **Lines:** ${lines.length} | **Words:** ${words} | **Characters:** ${chars}` +
          contentAnalysis +
          `\n**File Excerpt / Overview:**\n` +
          `\`\`\`${ext.toLowerCase()}\n${preview}\n${lines.length > 8 ? '… (more content in document)' : ''}\n\`\`\``
        );
      } else {
        sections.push(
          `### 📄 Attached Document: ${att.name}\n` +
          `- **Type:** ${ext} Document\n` +
          `- **Size:** ${sizeStr}\n` +
          `- **Status:** File ingested and referenced in session.`
        );
      }
    }
  }

  return sections.join('\n\n');
}
