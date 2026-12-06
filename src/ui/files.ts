export function download(name: string, url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}

export const fileName = (title: string, ext: string) => `${title.trim().replace(/[^\p{L}\p{N}]+/gu, '-') || 'house'}.${ext}`;

/** Download the project as a house file. */
export function saveHouse(project: unknown, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(project)], { type: 'application/json' }));
  download(fileName(name, 'house.json'), url);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
