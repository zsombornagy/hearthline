export function download(name: string, url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}

export const fileName = (title: string, ext: string) => `${title.trim().replace(/[^\p{L}\p{N}]+/gu, '-') || 'house'}.${ext}`;
