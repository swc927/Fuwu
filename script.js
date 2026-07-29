function isChinese(text) {
  return /[\u4e00-\u9fff]/.test(text);
}

function isEnglishFullName(text) {
  return /^[A-Za-z0-9.,'’&()\-\s]+$/.test(text) && !isChinese(text);
}

function detectSingleCompanyOnlyBlock(lines) {
  if (lines.length !== 1) return null;

  const line = lines[0].trim();

  const enCompanyRegex =
    /\b(Pte\.?\s*Ltd\.?|Sdn\.?\s*Bhd\.?|Ltd\.?|Corporation|Company|Inc\.?|Watch(es)?|Renovation|Renovation\sWorks)$/i;

  if (enCompanyRegex.test(line) && !isChinese(line)) {
    return line;
  }

  return null;
}

function detectMultipleEnglishCompaniesOnly(lines) {
  const enCompanyRegex =
    /\b(Pte\.?\s*Ltd\.?|Sdn\.?\s*Bhd\.?|Ltd\.?|Corporation|Company|Inc\.?)$/i;
  const matchedCompanies = lines
    .map((line) => line.trim())
    .filter((line) => enCompanyRegex.test(line));

  if (matchedCompanies.length === lines.length && matchedCompanies.length > 0) {
    return matchedCompanies;
  }

  return null;
}

function handleSingleCompanyWithDonorsBlock(lines) {
  if (
    lines.length >= 2 &&
    /^(.*\b(Pte\.?\s*Ltd\.?|Sdn\.?\s*Bhd\.?|Ltd\.?|Corporation|Company|Inc\.?))$/i.test(
      lines[0]
    )
  ) {
    const companyName = lines[0].trim();
    const donorNames = lines
      .slice(1)
      .map((line) => line.trim())
      .filter(Boolean);

    const allEnglish = donorNames.every((name) =>
      /^[A-Za-z][A-Za-z.'\-\s]*$/.test(name)
    );

    if (allEnglish) {
      return {
        isMatch: true,
        topNames: [companyName],
        middleChinese: [],
        middleEnglish: donorNames,
        hasHeJia: false,
      };
    }
  }
  return { isMatch: false };
}

function splitNameWithFamily(name) {
  const words = name.trim().split(/\s+/);

  if (words.includes("&") && /family/i.test(name) && words.length >= 3) {
    const andIndex = words.indexOf("&");
    const topLine = words.slice(0, andIndex).join(" ");
    const bottomLine = words.slice(andIndex).join(" ");
    return { top: topLine, bottom: bottomLine };
  }

  return null;
}

function createVerticalNameDiv(name, defaultFontSize) {
  name = name.replace(/\((.*?)\)/g, "（$1）");

  const div = document.createElement("div");
  div.className = "vertical-name";

  let customFontSize = defaultFontSize;
  const chineseOnly = name.replace(/[^\u4e00-\u9fa5]/g, "");
  const length = chineseOnly.length;

  if (length >= 13 && parseInt(defaultFontSize) > 30) {
    customFontSize = "40px";
  } else if (length >= 11 && parseInt(defaultFontSize) > 40) {
    customFontSize = "50px";
  } else if (length >= 7 && parseInt(defaultFontSize) > 60) {
    customFontSize = "60px";
  } else if (length >= 5 && parseInt(defaultFontSize) > 90) {
    customFontSize = "90px";
  }

  div.style.fontSize = customFontSize;

  const isMixed = /[\u4e00-\u9fa5]/.test(name) && /[A-Za-z]/.test(name);

  if (isMixed) {
    name.split("").forEach((char) => {
      const span = document.createElement("span");
      span.textContent = char;

      if (/[A-Za-z]/.test(char)) {
        span.style.writingMode = "horizontal-tb";
        span.style.display = "inline-block";
      } else if (/[\(\)（）]/.test(char)) {
        span.style.display = "inline-block";
      }

      div.appendChild(span);
    });
  } else {
    [...name].forEach((char) => {
      const span = document.createElement("span");
      span.textContent = char;

      if (/[\(\)（）]/.test(char)) {
        span.classList.add("rotated-bracket");
      }

      div.appendChild(span);
    });
  }

  return div;
}

function clearAll() {
  document.getElementById("input").value = "";
  document.getElementById("output").innerHTML = "";
  document.getElementById("pageCountDisplay").textContent = "";
}

function parseTabSeparatedRows(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "\t" && !inQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
      continue;
    }

    field += char;
  }

  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);

  return rows;
}

function getPageEntries(rawInput) {
  const excelRows = parseTabSeparatedRows(rawInput);
  const isNumberedExcelPaste =
    excelRows.length > 0 &&
    excelRows.every(
      (row) => row.length >= 2 && /^\d+$/.test(row[0].trim())
    );

  if (isNumberedExcelPaste) {
    return excelRows.map((row) => ({
      pageNumber: row[0].trim(),
      content: row.slice(1).join("\t").trim(),
    }));
  }

  const cleanInput = rawInput.replace(/&\s*\n\s*/g, "& ");
  return cleanInput
    .split(/\n\s*\n/)
    .map((content) => ({ pageNumber: "", content: content.trim() }))
    .filter((entry) => entry.content);
}

function appendPageNumber(page, pageNumber) {
  if (!pageNumber) return;

  const div = document.createElement("div");
  div.className = "page-number";
  div.textContent = pageNumber;
  page.appendChild(div);
}

function extractDeceasedEntries(lines) {
  const livingLines = [];
  const deceasedEntries = [];

  lines.forEach((line) => {
    const trimmedLine = line.trim();
    const deceasedMatch = trimmedLine.match(/^故\s*(.+)$/);

    if (deceasedMatch && deceasedMatch[1].trim()) {
      deceasedEntries.push(deceasedMatch[1].trim());
    } else if (/^All sentient beings$/i.test(trimmedLine)) {
      deceasedEntries.push(trimmedLine);
    } else {
      livingLines.push(line);
    }
  });

  return { livingLines, deceasedEntries };
}

function appendDeceasedSection(bottomZone, deceasedEntries) {
  if (deceasedEntries.length === 0) return;

  bottomZone.classList.add("has-deceased");
  if (deceasedEntries.length === 1) {
    bottomZone.classList.add("single-deceased");
  } else if (deceasedEntries.length === 2) {
    bottomZone.classList.add("two-deceased");
  }

  const section = document.createElement("div");
  section.className = "deceased-section";
  const longestNameLength = Math.max(
    ...deceasedEntries.map((name) => name.length)
  );
  let sharedFontSize = "48px";

  if (longestNameLength > 30) {
    sharedFontSize = "36px";
  } else if (longestNameLength > 20) {
    sharedFontSize = "42px";
  }

  deceasedEntries.forEach((name) => {
    const div = document.createElement("div");
    div.className = "deceased-entry";
    div.textContent = `（已故）${name}`;
    div.style.fontSize = sharedFontSize;
    section.appendChild(div);
  });

  bottomZone.appendChild(section);
}

function createVerticalNameDivWithTitle(name, defaultFontSize) {
  const knownTitles = [
    "PBM",
    "BBM",
    "BBM(L)",
    "PPA(G)",
    "PPA(P)",
    "JP",
    "JP(P)",
    "DMM",
  ];

  const div = document.createElement("div");
  div.className = "vertical-name";

  const match = name.match(/^([\u4e00-\u9fa5]+)([A-Z()]+)$/);
  if (match) {
    const chineseName = match[1];
    const title = match[2];

    const verticalPart = createVerticalNameDiv(chineseName, defaultFontSize);
    const titleDiv = document.createElement("div");
    titleDiv.className = "horizontal-letter";
    titleDiv.textContent = title;
    titleDiv.style.fontSize = "40px";
    titleDiv.style.textAlign = "center";
    titleDiv.style.marginTop = "10px";

    const container = document.createElement("div");
    container.style.display = "flex";
    container.style.flexDirection = "column";
    container.style.alignItems = "center";
    container.appendChild(verticalPart);
    container.appendChild(titleDiv);
    return container;
  }

  if (isEnglishFullName(name)) {
    const englishDiv = document.createElement("div");
    englishDiv.className = "english";
    englishDiv.textContent = name;
    englishDiv.style.fontSize = defaultFontSize;
    englishDiv.style.textAlign = "center";
    englishDiv.style.lineHeight = "1.2";
    englishDiv.style.marginTop = "5px";
    return englishDiv;
  }

  return createVerticalNameDiv(name, defaultFontSize);
}

function fixChineseCompanySplitRender() {
  const topSuffixRE =
    /(集團|有限公司|有限责任公司|私人有限公司|公司|中心|會館|學校|表行|農場|茶莊|餐馆|面包店|蝦餅)$/;

  document.querySelectorAll(".output-page").forEach((page) => {
    const topZone = page.querySelector(".top-zone");
    const middleZone = page.querySelector(".middle-zone");

    const topNames = Array.from(topZone.querySelectorAll("div"))
      .map((div) => div.textContent.trim())
      .filter((text) => topSuffixRE.test(text));

    const hasVerticalNames = middleZone.querySelector(".vertical-name");
    const hasEnglish = middleZone.querySelector(".english");
    const hasHeJia = middleZone.textContent.includes("合家");

    if (
      topNames.length > 0 &&
      topNames.length <= 3 &&
      !hasVerticalNames &&
      !hasEnglish &&
      !hasHeJia
    ) {
      topNames.forEach((companyName) => {
        const matchingDiv = Array.from(topZone.querySelectorAll("div")).find(
          (d) => d.textContent.trim() === companyName
        );
        if (matchingDiv) {
          topZone.removeChild(matchingDiv);
        }

        const newDiv = createVerticalNameDivWithTitle(companyName, "60px");
        newDiv.style.margin = "0 15px";

        let fixedRow = page.querySelector(
          ".middle-zone.chinese-wrapper.fixed-reinsert"
        );
        if (!fixedRow) {
          fixedRow = document.createElement("div");
          fixedRow.className = "middle-zone chinese-wrapper fixed-reinsert";
          fixedRow.style.alignItems = "center";
          middleZone.appendChild(fixedRow);
        }

        fixedRow.appendChild(newDiv);
      });
    }
  });
}

function paginateChineseNames(chineseNames, maxPerPage = 70) {
  const pages = [];
  for (let i = 0; i < chineseNames.length; i += maxPerPage) {
    pages.push(chineseNames.slice(i, i + maxPerPage));
  }
  return pages;
}

function renderPage(
  topNames,
  middleChinese,
  middleEnglish,
  hasHeJia,
  pageNumber = "",
  deceasedEntries = []
) {
  const output = document.getElementById("output");
  const wrapper = document.createElement("div");
  wrapper.className = "output-wrapper";

  const page = document.createElement("div");
  page.className = "output-page";
  Object.assign(page.style, {
    width: "2480px",
    height: "1754px",
    backgroundImage: "url('Fuwu.jpg')",
    backgroundSize: "cover",
    backgroundPosition: "center",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "40px",
    position: "relative",
  });

  const topZone = document.createElement("div");
  topZone.className = "zone top-zone";

  topNames.forEach((name) => {
    const div = document.createElement("div");
    div.textContent = name;

    if (name.length >= 50) {
      div.style.fontSize = "30px";
    } else if (name.length >= 40) {
      div.style.fontSize = "34px";
    } else if (name.length >= 30) {
      div.style.fontSize = "36px";
    } else {
      div.style.fontSize = "40px";
    }

    topZone.appendChild(div);
  });

  const middleZone = document.createElement("div");
  middleZone.className = "zone middle-zone";

  const chinesePages = paginateChineseNames(middleChinese, 70);
  chinesePages.forEach((subset, pageIndex) => {
    let row1 = [],
      row2 = [],
      row3 = [],
      row4 = [],
      row5 = [];
    let chineseFontSize = "40px";

    if (subset.length <= 2) {
      row1 = subset;
      chineseFontSize = "120px";
    } else if (subset.length <= 4) {
      row1 = subset;
      chineseFontSize = "100px";
    } else if (subset.length <= 8) {
      const half = Math.ceil(subset.length / 2);
      row1 = subset.slice(0, half);
      row2 = subset.slice(half);
      chineseFontSize = "70px";
    } else if (subset.length <= 13) {
      const half = Math.ceil(subset.length / 2);
      row1 = subset.slice(0, half);
      row2 = subset.slice(half);
      chineseFontSize = "60px";
    } else if (subset.length <= 18) {
      const third = Math.ceil(subset.length / 3);
      row1 = subset.slice(0, third);
      row2 = subset.slice(third, third * 2);
      row3 = subset.slice(third * 2);
      chineseFontSize = "48px";
    } else if (subset.length <= 24) {
      const third = Math.ceil(subset.length / 3);
      row1 = subset.slice(0, third);
      row2 = subset.slice(third, third * 2);
      row3 = subset.slice(third * 2);
      chineseFontSize = "42px";
    } else if (subset.length <= 36) {
      const quarter = Math.ceil(subset.length / 4);
      row1 = subset.slice(0, quarter);
      row2 = subset.slice(quarter, quarter * 2);
      row3 = subset.slice(quarter * 2, quarter * 3);
      row4 = subset.slice(quarter * 3);
      chineseFontSize = "36px";
    } else {
      const fifth = Math.ceil(subset.length / 5);
      row1 = subset.slice(0, fifth);
      row2 = subset.slice(fifth, fifth * 2);
      row3 = subset.slice(fifth * 2, fifth * 3);
      row4 = subset.slice(fifth * 3, fifth * 4);
      row5 = subset.slice(fifth * 4);
      chineseFontSize = "32px";
    }

    const rows = [row1, row2, row3, row4, row5];
    rows.forEach((row, idx) => {
      if (row.length === 0) return;
      const div = document.createElement("div");
      div.className = "middle-zone chinese-wrapper";
      if (row5.length > 0) {
        div.style.marginTop = idx === 0 ? "80px" : "10px";
        div.style.gap = "5px";
      }
      row.forEach((name) => {
        div.appendChild(createVerticalNameDivWithTitle(name, chineseFontSize));
      });
      middleZone.appendChild(div);
    });
  });

  if (
    middleChinese.length === 0 &&
    middleEnglish.length === 1 &&
    !hasHeJia &&
    /&\s*Family/i.test(middleEnglish[0])
  ) {
    const familySplit = splitNameWithFamily(middleEnglish[0]);
    if (familySplit) {
      const divTop = document.createElement("div");
      divTop.className = "corporate-only-centre";
      divTop.textContent = familySplit.top;

      const divBottom = document.createElement("div");
      divBottom.className = "corporate-only-centre";
      divBottom.textContent = familySplit.bottom;

      [divTop, divBottom].forEach((div) => {
        div.style.fontSize = "70px";
        div.style.fontWeight = "bold";
        div.style.textAlign = "center";
        div.style.marginTop = "5px";
        div.style.lineHeight = "1.2";
      });

      middleZone.appendChild(divTop);
      middleZone.appendChild(divBottom);
      middleEnglish = [];
    }
  }

  if (
    middleChinese.length === 0 &&
    middleEnglish.length === 1 &&
    !hasHeJia &&
    /&\s*Family/i.test(middleEnglish[0])
  ) {
    const familySplit = splitNameWithFamily(middleEnglish[0]);
    if (familySplit) {
      const divTop = document.createElement("div");
      divTop.className = "corporate-only-centre";
      divTop.textContent = familySplit.top;

      const divBottom = document.createElement("div");
      divBottom.className = "corporate-only-centre";
      divBottom.textContent = familySplit.bottom;

      [divTop, divBottom].forEach((div) => {
        div.style.fontSize = "70px";
        div.style.fontWeight = "bold";
        div.style.textAlign = "center";
        div.style.marginTop = "5px";
        div.style.lineHeight = "1.2";
      });

      middleZone.appendChild(divTop);
      middleZone.appendChild(divBottom);
      middleEnglish = [];
    }
  }

  if (middleEnglish.length > 0) {
    const englishWrapper = document.createElement("div");
    englishWrapper.className = "middle-zone";

    if (middleChinese.length > 0) {
      englishWrapper.style.marginTop = "10px";
    }

    middleEnglish.forEach((name) => {
      const divGroup = document.createElement("div");
      divGroup.style.display = "flex";
      divGroup.style.flexDirection = "column";
      divGroup.style.alignItems = "center";

      let topLine = name;
      let bottomLine = "";
      const isSolo = middleEnglish.length === 1 && !/&\s*Family/i.test(name);

      const familySplit = splitNameWithFamily(name);

      if (familySplit) {
        const words = familySplit.top.trim().split(/\s+/);
        if (words.length === 4) {
          topLine = words[0];
          bottomLine = words.slice(1).join(" ") + " " + familySplit.bottom;
        } else if (words.length === 3) {
          topLine = words.slice(0, 2).join(" ");
          bottomLine = words[2] + " " + familySplit.bottom;
        } else {
          topLine = familySplit.top;
          bottomLine = familySplit.bottom;
        }
      } else if (
        isSolo &&
        name.length > 25 &&
        /\b(Pte\.?\s*Ltd\.?|Sdn\.?\s*Bhd\.?|Ltd\.?|Corporation|Company|Inc\.?)$/i.test(
          name
        )
      ) {
        const words = name.trim().split(/\s+/);
        if (words.length >= 5) {
          topLine = words.slice(0, 2).join(" ");
          bottomLine = words.slice(2).join(" ");
        }
      }

      const divTop = document.createElement("div");
      divTop.className = "english";
      divTop.textContent = topLine;

      const divBottom = document.createElement("div");
      divBottom.className = "english";
      divBottom.textContent = bottomLine;

      [divTop, divBottom].forEach((div) => {
        div.style.fontSize = isSolo ? "80px" : "40px";
        div.style.textAlign = "center";
        div.style.lineHeight = "1.2";
        div.style.marginTop = "5px";
      });

      divGroup.appendChild(divTop);
      if (bottomLine) {
        divGroup.appendChild(divBottom);
      } else {
        divTop.style.fontSize = isSolo ? "60px" : "40px";
      }

      englishWrapper.appendChild(divGroup);
    });

    middleZone.appendChild(englishWrapper);
  }

  const bottomZone = document.createElement("div");
  bottomZone.className = "zone bottom-zone";
  appendDeceasedSection(bottomZone, deceasedEntries);

  if (hasHeJia) {
    const div = document.createElement("div");
    div.textContent = "合家";
    bottomZone.appendChild(div);
  }

  page.appendChild(topZone);
  page.appendChild(middleZone);
  page.appendChild(bottomZone);
  appendPageNumber(page, pageNumber);
  wrapper.appendChild(page);
  output.appendChild(wrapper);
}

function generate() {
  const rawInput = document.getElementById("input").value.trim();
  const pageEntries = getPageEntries(rawInput);

  const output = document.getElementById("output");
  output.innerHTML = "";

  pageEntries.forEach(({ content: block, pageNumber }) => {
    block = block.replace(/\u00A0/g, " ");
    let lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const deceasedResult = extractDeceasedEntries(lines);
    lines = deceasedResult.livingLines;
    const deceasedEntries = deceasedResult.deceasedEntries;

    const multiCompanies = detectMultipleEnglishCompaniesOnly(lines);
    const blockIsPureEnglish = lines.every((line) =>
      /^[A-Za-z0-9\s.,'’&()\-]+$/.test(line)
    );

    if (multiCompanies && multiCompanies.length > 1 && blockIsPureEnglish) {
      renderPage(
        multiCompanies,
        [],
        [],
        false,
        pageNumber,
        deceasedEntries
      );
      return;
    }

    const singleCompany = detectSingleCompanyOnlyBlock(lines);
    if (singleCompany) {
      renderPage(
        [],
        [],
        [singleCompany],
        false,
        pageNumber,
        deceasedEntries
      );
      return;
    }

    const fixedBlock = handleSingleCompanyWithDonorsBlock(lines);
    if (fixedBlock.isMatch) {
      renderPage(
        fixedBlock.topNames,
        fixedBlock.middleChinese,
        fixedBlock.middleEnglish,
        fixedBlock.hasHeJia,
        pageNumber,
        deceasedEntries
      );
      return;
    }

    let topNames = [];
    let middleChinese = [];
    let middleEnglish = [];
    let hasHeJia = false;
    let topNamesSet = new Set();

    const zhCompanyRE =
      /(集團|有限公司|有限责任公司|私人有限公司|表行|茶莊|農場|公司|中心|會館|學校|新記|餐馆|面包店|蝦餅)$/;
    const enSuffixes = [
      "Pte\\.?\\sLtd\\.?",
      "Ltd\\.?",
      "Sdn\\.?\\sBhd\\.?",
      "Corporation",
      "Company",
      "Inc\\.?",
      "LLP",
      "PLC",

      "Construction",
      "Graphics",
      "Engineering",
      "Renovation\\sWorks",
      "Trading",
      "Services",
      "Hacking\\s&\\sRenovation\\sWorks",
    ];

    const enSuffixRE = new RegExp(`(${enSuffixes.join("|")})$`, "i");
    const commaSplitRE = /[,，]+/;

    lines.forEach((line) => {
      line = line
        .replace(
          /\(\s*([A-Za-z][A-Za-z.'’&-]*(?:\s+[A-Za-z][A-Za-z.'’&-]*)+)\s*\)/g,
          (match, englishName) => {
            middleEnglish.push(englishName.trim().replace(/\s+/g, " "));
            return "";
          }
        )
        .trim();

      if (!line) return;

      line.split(commaSplitRE).forEach((chunk) => {
        const trimmedChunk = chunk.trim();

        const isLikelyCompany =
          /\b(Pte\.?\s*Ltd\.?|Ltd\.?|Sdn\.?\s*Bhd\.?|Corporation|Company|Inc\.?|Graphics\.?|Textile\.?|Supplier\.?|Watch(es)?|Works)$/i.test(
            trimmedChunk
          );

        if (isEnglishFullName(trimmedChunk) && !isLikelyCompany) {
          middleEnglish.push(trimmedChunk);
          return;
        }

        if (/&\s*Family/i.test(line)) {
          middleEnglish.push(line.trim());
          return;
        }

        const tokens = chunk.trim().split(/\s+/).filter(Boolean);
        const joined = tokens.join(" ");
        const capitalisedWords = tokens.filter((w) =>
          /^[A-Z&][a-zA-Z&]*$/.test(w)
        );

        let bestCompanyIdx = -1;
        let bestCompanyName = "";

        for (let i = 0; i < tokens.length; i++) {
          const slice = tokens.slice(i).join(" ");
          if (enSuffixRE.test(slice)) {
            bestCompanyIdx = i;
            bestCompanyName = slice;
            break;
          }
        }

        if (bestCompanyIdx >= 0) {
          const donors = tokens.slice(0, bestCompanyIdx);
          const cleanCompany = bestCompanyName.trim();

          if (
            !topNames.some(
              (n) => n.trim().toLowerCase() === cleanCompany.toLowerCase()
            )
          ) {
            topNames.push(cleanCompany);
            topNamesSet.add(cleanCompany.toLowerCase());
          }

          if (donors.length > 0) {
            const donorName = donors.join(" ").trim();
            if (donorName) {
              middleEnglish.push(donorName);
            }
          }

          return;
        }

        if (
          capitalisedWords.length >= 3 &&
          /Renovation|Construction|Engineering|Works|Services|Trading|Design|Hacking|Interior|Builder|Cleaning|Maintenance|Graphics/i.test(
            joined
          )
        ) {
          if (!topNames.includes(joined)) topNames.push(joined);
          return;
        }

        if (!tokens.length) return;

        let bestCompanyMatch = null;
        let matchStart = -1;
        let matchEnd = -1;

        for (let start = 0; start < tokens.length; start++) {
          let candidate = "";
          for (let end = start; end < tokens.length; end++) {
            const slice = tokens.slice(start, end + 1).join("");
            if (zhCompanyRE.test(slice)) {
              bestCompanyMatch = slice;
              matchStart = start;
              matchEnd = end;
            }
          }
        }

        if (bestCompanyMatch) {
          const companyTokens = tokens.slice(matchStart, matchEnd + 1);
          const donorTokens = tokens
            .slice(0, matchStart)
            .concat(tokens.slice(matchEnd + 1));
          const company = companyTokens.join("");
          const cleanCompany = company.trim();
          if (
            !topNames.some(
              (n) => n.trim().toLowerCase() === cleanCompany.toLowerCase()
            )
          ) {
            topNames.push(cleanCompany);
            topNamesSet.add(cleanCompany.toLowerCase());
          }
          donorTokens.forEach(classifyToken);
          return;
        }

        let buffer = [];
        tokens.forEach((word, idx) => {
          buffer.push(word);
          if (enSuffixRE.test(buffer.join(" "))) {
            const name = buffer.join(" ");
            const cleanName = name.trim();
            const normalised = cleanName.toLowerCase();

            if (
              !topNamesSet.has(normalised) &&
              !middleEnglish.includes(cleanName)
            ) {
              topNames.push(cleanName);
              topNamesSet.add(normalised);
            }

            buffer.length = 0;
            return;
          }

          if (idx === tokens.length - 1 && buffer.length >= 2) {
            const allCapitalised = buffer.every((w) =>
              /^[A-Z][a-zA-Z]+$/.test(w)
            );
            if (allCapitalised) {
              const name = buffer.join(" ");
              const cleanName = name.trim();
              if (
                !topNames.some(
                  (n) => n.trim().toLowerCase() === cleanName.toLowerCase()
                )
              ) {
                topNames.push(cleanName);
              }
              buffer = [];
              return;
            }
          }
        });

        if (buffer.length > 0) {
          buffer.forEach(classifyToken);
        }
      });
    });

    topNames = [...new Set(topNames.map((n) => n.trim()))];

    middleEnglish = [...new Set(middleEnglish.map((n) => n.trim()))].filter(
      (name) => {
        const norm = name.trim().toLowerCase();
        return !topNames.some(
          (top) =>
            top.trim().toLowerCase() === norm ||
            top.trim().toLowerCase().includes(norm) ||
            norm.includes(top.trim().toLowerCase())
        );
      }
    );

    document.getElementById("output").scrollIntoView({ behavior: "smooth" });

    if (
      middleChinese.length === 0 &&
      !hasHeJia &&
      middleEnglish.length >= 3 &&
      middleEnglish.every((word) => /^[A-Z][a-z]+$/.test(word))
    ) {
      middleEnglish = [middleEnglish.join(" ")];
    }

    function classifyToken(tok) {
      if (!tok) return;

      if (tok.includes("合家")) {
        hasHeJia = true;
        const donor = tok.replace("合家", "").trim();
        if (donor) middleChinese.push(donor);
        return;
      }

      if (
        /^[A-Za-z0-9\s&,.]+$/.test(tok) &&
        /\b(Pte\.?\s?Ltd\.?|Ltd\.?|Sdn\.?\s?Bhd\.?|Inc\.?|LLP|PLC|Corporation|Company)\b/i.test(
          tok
        )
      ) {
        const cleanTok = tok.trim();
        const normalised = cleanTok.toLowerCase();
        if (
          !topNamesSet.has(normalised) &&
          !middleEnglish.some((n) => n.trim().toLowerCase() === normalised)
        ) {
          middleEnglish.push(cleanTok);
        }
        return;
      }

      if (!isChinese(tok) && /[A-Za-z]/.test(tok)) {
        const cleanTok = tok.trim().toLowerCase();
        if (!topNamesSet.has(cleanTok)) {
          middleEnglish.push(tok);
        }
        return;
      }

      if (isChinese(tok)) {
        middleChinese.push(tok);
      } else {
        middleEnglish.push(tok);
      }
    }

    const wrapper = document.createElement("div");
    wrapper.className = "output-wrapper";

    const page = document.createElement("div");
    page.className = "output-page";
    Object.assign(page.style, {
      width: "2480px",
      height: "1754px",
      backgroundImage: "url('Fuwu.jpg')",
      backgroundSize: "cover",
      backgroundPosition: "center",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "40px",
      position: "relative",
    });

    if (
      middleChinese.length === 0 &&
      middleEnglish.length === 0 &&
      !hasHeJia &&
      topNames.length > 0
    ) {
      topNames.forEach((name) => {
        if (/[\u4e00-\u9fff]/.test(name)) {
          middleChinese.push(name);
        } else {
          middleEnglish.push(name);
        }
      });
      topNames = [];
    }

    const topZone = document.createElement("div");
    topZone.className = "zone top-zone";
    if (topNames.length > 0) {
      topNames = topNames.filter((name) => {
        const norm = name.trim().toLowerCase();
        return !middleEnglish.some(
          (middle) =>
            middle.trim().toLowerCase() === norm ||
            middle.trim().toLowerCase().includes(norm) ||
            norm.includes(middle.trim().toLowerCase())
        );
      });

      topNames.forEach((name) => {
        const div = document.createElement("div");
        div.textContent = name;

        if (
          topNames.length === 1 &&
          name.length < 35 &&
          (enSuffixRE.test(name) ||
            zhCompanyRE.test(name.replace(/\s+/g, "")))
        ) {
          div.style.fontSize = "70px";
        } else if (name.length >= 50) {
          div.style.fontSize = "30px";
        } else if (name.length >= 40) {
          div.style.fontSize = "34px";
        } else if (name.length >= 30) {
          div.style.fontSize = "36px";
        } else {
          div.style.fontSize = "40px";
        }

        topZone.appendChild(div);
      });

      middleEnglish = middleEnglish.filter((name) => {
        const normalised = name.trim().toLowerCase();
        return !topNames.some((top) => {
          const topNorm = top.trim().toLowerCase();
          return (
            normalised === topNorm ||
            normalised.includes(topNorm) ||
            topNorm.includes(normalised)
          );
        });
      });
    }

    const middleZone = document.createElement("div");
    middleZone.className = "zone middle-zone";
    if (topNames.length === 0) {
      middleZone.classList.add("no-top");
    }
    if (deceasedEntries.length > 0) {
      middleZone.classList.add("with-deceased");
    }

    const chinesePages = paginateChineseNames(middleChinese, 70);
    chinesePages.forEach((subset, pageIndex) => {
      let row1 = [],
        row2 = [],
        row3 = [],
        row4 = [],
        row5 = [];
      let chineseFontSize = "40px";

      if (subset.length <= 2) {
        row1 = subset;
        chineseFontSize = "120px";
      } else if (subset.length <= 4) {
        row1 = subset;
        chineseFontSize = "100px";
      } else if (subset.length <= 8) {
        const half = Math.ceil(subset.length / 2);
        row1 = subset.slice(0, half);
        row2 = subset.slice(half);
        chineseFontSize = "70px";
      } else if (subset.length <= 13) {
        const half = Math.ceil(subset.length / 2);
        row1 = subset.slice(0, half);
        row2 = subset.slice(half);
        chineseFontSize = "60px";
      } else if (subset.length <= 18) {
        const third = Math.ceil(subset.length / 3);
        row1 = subset.slice(0, third);
        row2 = subset.slice(third, third * 2);
        row3 = subset.slice(third * 2);
        chineseFontSize = "48px";
      } else if (subset.length <= 24) {
        const third = Math.ceil(subset.length / 3);
        row1 = subset.slice(0, third);
        row2 = subset.slice(third, third * 2);
        row3 = subset.slice(third * 2);
        chineseFontSize = "42px";
      } else if (subset.length <= 36) {
        const quarter = Math.ceil(subset.length / 4);
        row1 = subset.slice(0, quarter);
        row2 = subset.slice(quarter, quarter * 2);
        row3 = subset.slice(quarter * 2, quarter * 3);
        row4 = subset.slice(quarter * 3);
        chineseFontSize = "36px";
      } else {
        const fifth = Math.ceil(subset.length / 5);
        row1 = subset.slice(0, fifth);
        row2 = subset.slice(fifth, fifth * 2);
        row3 = subset.slice(fifth * 2, fifth * 3);
        row4 = subset.slice(fifth * 3, fifth * 4);
        row5 = subset.slice(fifth * 4);
        chineseFontSize = "32px";
      }

      const rows = [row1, row2, row3, row4, row5];
      rows.forEach((row, idx) => {
        if (row.length === 0) return;
        const div = document.createElement("div");
        div.className = "middle-zone chinese-wrapper";
        if (row5.length > 0) {
          div.style.marginTop = idx === 0 ? "80px" : "10px";
          div.style.gap = "5px";
        }
        row.forEach((name) => {
          div.appendChild(
            createVerticalNameDivWithTitle(name, chineseFontSize)
          );
        });
        middleZone.appendChild(div);
      });
    });

    if (middleEnglish.length > 0) {
      const englishWrapper = document.createElement("div");
      englishWrapper.className = "middle-zone";
      const familySplit =
        middleEnglish.length === 1
          ? splitNameWithFamily(middleEnglish[0])
          : null;
      const renderedEnglishNames = familySplit
        ? [familySplit.top, familySplit.bottom]
        : middleEnglish;
      const longestEnglishName = Math.max(
        ...renderedEnglishNames.map((name) => name.trim().length)
      );
      let sharedEnglishFontSize;

      if (familySplit) {
        sharedEnglishFontSize = "80px";
      } else if (middleEnglish.length === 1 && longestEnglishName <= 20) {
        sharedEnglishFontSize = "80px";
      } else if (longestEnglishName > 40) {
        sharedEnglishFontSize = "36px";
      } else if (longestEnglishName > 30) {
        sharedEnglishFontSize = "42px";
      } else if (longestEnglishName > 20) {
        sharedEnglishFontSize = "48px";
      } else {
        sharedEnglishFontSize = "56px";
      }

      if (middleChinese.length > 0) {
        englishWrapper.style.marginTop = "10px";
      }

      renderedEnglishNames.forEach((name) => {
        const div = document.createElement("div");
        div.className = "english";
        div.textContent = name;
        div.style.fontSize = sharedEnglishFontSize;

        englishWrapper.appendChild(div);
      });

      middleZone.appendChild(englishWrapper);
    }

    const bottomZone = document.createElement("div");
    bottomZone.className = "zone bottom-zone";
    appendDeceasedSection(bottomZone, deceasedEntries);
    const isAllDeceased =
      deceasedEntries.length > 0 &&
      topNames.length === 0 &&
      middleChinese.length === 0 &&
      middleEnglish.length === 0 &&
      !hasHeJia;

    if (isAllDeceased) {
      page.classList.add("all-deceased");
    }

    if (hasHeJia) {
      const div = document.createElement("div");
      div.textContent = "合家";

      const totalMiddle = middleChinese.length + middleEnglish.length;
      const middleWrappers = middleZone.querySelectorAll(
        ".middle-zone.chinese-wrapper"
      );
      const middleRows = middleWrappers.length;

      if (totalMiddle <= 13) {
        const middleRows = middleZone.querySelectorAll(
          ".middle-zone.chinese-wrapper"
        ).length;

        const divStyle = {
          position: "absolute",
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: "99",
          padding: "0 20px",
        };

        if (middleRows <= 2) {
          const base = 410;
          const boost = Math.min((13 - totalMiddle) * 5, 110);
          divStyle.bottom = "20px";
        } else {
          divStyle.bottom = "410px";
        }

        Object.assign(div.style, divStyle);
      }

      bottomZone.appendChild(div);
    }

    page.appendChild(topZone);
    page.appendChild(middleZone);
    page.appendChild(bottomZone);
    appendPageNumber(page, pageNumber);
    wrapper.appendChild(page);
    output.appendChild(wrapper);
  });

  const totalPages = document.querySelectorAll(".output-page").length;
  document.getElementById(
    "pageCountDisplay"
  ).textContent = `Total Pages: ${totalPages}`;
}

function exportToPDF() {
  const pages = document.querySelectorAll(".output-page");
  const wrappers = document.querySelectorAll(".output-wrapper");

  wrappers.forEach((wrapper) => {
    wrapper.style.transform = "none";
  });

  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [2480, 1754],
  });

  let currentIndex = 0;

  function captureNextPage() {
    if (currentIndex >= pages.length) {
      wrappers.forEach((wrapper) => {
        wrapper.style.transform = "scale(0.4)";
        wrapper.style.transformOrigin = "top left";
      });

      pdf.save("Fuwu.pdf");
      return;
    }

    const currentPage = pages[currentIndex];

    document.fonts.ready.then(() => {
      requestAnimationFrame(() => {
        setTimeout(() => {
          document.body.classList.add("pdf-mode");

          html2canvas(currentPage, {
            allowTaint: true,
            useCORS: true,
            scale: 2,
            scrollY: -window.scrollY,
            backgroundColor: null,
            windowWidth: 2480,
            windowHeight: 1754,
          }).then((canvas) => {
            const imgData = canvas.toDataURL("image/jpeg", 1.0);

            if (currentIndex > 0) {
              pdf.addPage();
            }

            pdf.addImage(imgData, "JPEG", 0, 0, 2480, 1754);
            currentIndex++;
            captureNextPage();
          });
          document.body.classList.remove("pdf-mode");
        }, 300);
      });
    });
  }

  captureNextPage();
}
