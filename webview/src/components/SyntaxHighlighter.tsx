// ============================================================
// Syntax Highlighter Component
// ============================================================

import React from 'react';

interface SyntaxHighlighterProps {
  content: string;
  language: 'json' | 'xml' | 'html' | 'text';
  className?: string;
}

export function SyntaxHighlighter({ content, language, className = '' }: SyntaxHighlighterProps) {
  const highlighted = React.useMemo(() => {
    switch (language) {
      case 'json':
        return highlightJson(content);
      case 'xml':
      case 'html':
        return highlightXml(content);
      default:
        return escapeHtml(content);
    }
  }, [content, language]);

  return (
    <pre
      className={`syntax-highlighter ${language} ${className}`}
      dangerouslySetInnerHTML={{ __html: highlighted }}
    />
  );
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function highlightJson(json: string): string {
  try {
    const parsed = JSON.parse(json);
    const formatted = JSON.stringify(parsed, null, 2);
    return syntaxHighlightJson(formatted);
  } catch {
    return escapeHtml(json);
  }
}

function syntaxHighlightJson(json: string): string {
  json = escapeHtml(json);

  // Highlight strings
  json = json.replace(/&quot;(.*?)&quot;/g, '<span class="string">"$1"</span>');

  // Highlight numbers
  json = json.replace(/\b(\d+\.?\d*)\b/g, '<span class="number">$1</span>');

  // Highlight booleans and null
  json = json.replace(/\b(true|false|null)\b/g, '<span class="boolean">$1</span>');

  // Highlight keys (before colon)
  json = json.replace(/<span class="string">"(.*?)"<\/span>(\s*:)/g, '<span class="key">"$1"</span>$2');

  return json;
}

function highlightXml(xml: string): string {
  xml = escapeHtml(xml);

  // Highlight tags
  xml = xml.replace(/(&lt;\/?)([\w-]+)/g, '$1<span class="tag">$2</span>');

  // Highlight attributes
  xml = xml.replace(/\s([\w-]+)=/g, ' <span class="attr">$1</span>=');

  // Highlight attribute values
  xml = xml.replace(/=(&quot;.*?&quot;)/g, '=<span class="string">$1</span>');

  // Highlight comments
  xml = xml.replace(/(&lt;!--.*?--&gt;)/g, '<span class="comment">$1</span>');

  return xml;
}
