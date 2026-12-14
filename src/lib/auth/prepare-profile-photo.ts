export async function makeAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Please choose an image smaller than 8MB.");

  const source = await createImageBitmap(file);
  const size = Math.min(source.width, source.height);
  const sx = (source.width - size) / 2;
  const sy = (source.height - size) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 640;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to edit the selected image.");
  context.drawImage(source, sx, sy, size, size, 0, 0, 640, 640);
  source.close();

  return canvas.toDataURL("image/jpeg", 0.82);
}
