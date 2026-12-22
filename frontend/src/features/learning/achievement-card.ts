export const achievementCardSize = { width: 880, height: 440 };

export function createAchievementCard(title: string, description: string) {
  const canvas = document.createElement("canvas");
  const { width, height } = achievementCardSize;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return Promise.resolve(null);

  context.fillStyle = "#102939";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#477984";
  context.lineWidth = 2;
  context.strokeRect(26, 26, width - 52, height - 52);

  context.fillStyle = "#8fddcb";
  context.font = "bold 27px system-ui, sans-serif";
  context.fillText("EDUSKY", 68, 97);
  context.fillRect(68, 145, 52, 4);

  context.fillStyle = "#fff";
  context.font = "bold 52px system-ui, sans-serif";
  context.fillText(title, 68, 245, width - 136);
  context.fillStyle = "#cfe9e5";
  context.font = "25px system-ui, sans-serif";
  context.fillText(description, 68, 304, width - 136);

  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
}
