export async function readScriptFile(file: File) {
  const lowerName = file.name.toLowerCase();

  if (
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".markdown")
  ) {
    return file.text();
  }

  if (lowerName.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value.trim();
  }

  if (lowerName.endsWith(".doc")) {
    throw new Error("旧版 .doc 格式暂不支持，请先另存为 .docx。");
  }

  throw new Error("暂只支持 .txt、.md、.markdown、.docx 文件。");
}
