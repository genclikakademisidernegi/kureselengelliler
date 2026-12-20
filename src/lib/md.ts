// Kısa biyografiler için çok basit Markdown → HTML (paragraf, kalın, italik, link).
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function marked(md: string): string {
  return md.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    let h = esc(p)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    if (/^- /.test(p)) return '<ul>' + h.split(/\n- ?/).map((l) => `<li>${l.replace(/^- /, '')}</li>`).join('') + '</ul>';
    return `<p>${h.replace(/\n/g, '<br>')}</p>`;
  }).join('');
}
