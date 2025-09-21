
declare var pdfjsLib: any;
declare var mammoth: any;
declare var readPptxFile: any;

export const parseFile = async (file: File): Promise<string> => {
  const extension = file.name.split('.').pop()?.toLowerCase();
  
  if (extension === 'pdf') {
    return parsePdf(file);
  } else if (extension === 'docx') {
    return parseDocx(file);
  } else if (extension === 'txt') {
    return parseTxt(file);
  } else if (extension === 'pptx') {
    return parsePptx(file);
  } else {
    throw new Error(`Unsupported file type: ${extension}`);
  }
};

const parseTxt = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      resolve(event.target?.result as string);
    };
    reader.onerror = (error) => {
      reject(error);
    };
    reader.readAsText(file);
  });
};

const parsePdf = async (file: File): Promise<string> => {
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onload = async (event) => {
      try {
        const arrayBuffer = event.target?.result;
        if (!arrayBuffer) {
            reject('Could not read PDF file');
            return;
        }
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let textContent = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const text = await page.getTextContent();
          textContent += text.items.map((item: any) => item.str).join(' ');
          textContent += '\n\n';
        }
        resolve(textContent);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
};

const parseDocx = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const arrayBuffer = event.target?.result;
            if (arrayBuffer) {
                mammoth.extractRawText({ arrayBuffer: arrayBuffer })
                    .then((result: any) => resolve(result.value))
                    .catch(reject);
            } else {
                reject("Could not read DOCX file");
            }
        };
        reader.onerror = (error) => reject(error);
        reader.readAsArrayBuffer(file);
    });
};

const parsePptx = async (file: File): Promise<string> => {
    // Using the new library @i-cell/read-pptx-file
    // The global is an object `readPptxFile` containing the actual function.
    const content = await readPptxFile.readPptxFile({ file });
    // The library returns null for empty presentations, so we coalesce to an empty string.
    return content || "";
};
