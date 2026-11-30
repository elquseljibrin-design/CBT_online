// src/lib/exportUtils.ts
import { Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, HeadingLevel } from "docx";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Blueprint, Question, QUESTION_TYPE_LABELS } from "../types.ts";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportQuestionsToWord(questions: Question[], title: string, includeKeys = false) {
  const children: Paragraph[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 240 },
    }),
  ];

  questions.forEach((q, idx) => {
    if (q.stimulusText) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: q.stimulusText, italics: true, size: 22 })],
          spacing: { before: 160, after: 80 },
        })
      );
    }
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: `${idx + 1}. `, bold: true, size: 22 }),
          new TextRun({ text: q.promptText, size: 22 }),
        ],
        spacing: { before: 120, after: 80 },
      })
    );

    q.options.forEach((o) => {
      const line =
        q.questionType === "MENJODOHKAN"
          ? `   ${o.optionKey}. ${o.optionText}  <--->  ${o.matchText || ""}`
          : `   ${o.optionKey}. ${o.optionText}`;
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 21 })],
          spacing: { after: 40 },
        })
      );
    });

    if (includeKeys) {
      const keyStr = typeof q.answerKey === "string" ? q.answerKey : JSON.stringify(q.answerKey);
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `KUNCI: ${keyStr}`, bold: true, size: 20 }),
            ...(q.explanation ? [new TextRun({ text: ` | Pembahasan: ${q.explanation}`, size: 20 })] : []),
          ],
          spacing: { after: 160 },
        })
      );
    }
  });

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${title.replace(/\s+/g, "_")}.docx`);
}

export async function exportQuestionCardsToWord(questions: Question[], subjectName: string) {
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      text: `KARTU SOAL DIGITAL — ${subjectName}`,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 200 },
    }),
  ];

  questions.forEach((q, idx) => {
    const keyStr = typeof q.answerKey === "string" ? q.answerKey : JSON.stringify(q.answerKey);
    const table = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph(`No. Soal: ${idx + 1} (${q.code})`)] }),
            new TableCell({ children: [new Paragraph(`Kognitif: ${q.cognitiveLevel} | ${q.difficulty}`)] }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph(`Materi: ${q.topic}`)] }),
            new TableCell({ children: [new Paragraph(`Bentuk: ${QUESTION_TYPE_LABELS[q.questionType]}`)] }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              columnSpan: 2,
              children: [
                new Paragraph(`Indikator: ${q.indicatorText || "-"}`),
                new Paragraph(`Soal: ${q.stimulusText ? q.stimulusText + "\n" : ""}${q.promptText}`),
                new Paragraph(`Kunci Jawaban: ${keyStr}`),
                new Paragraph(`Pembahasan: ${q.explanation || "-"}`),
              ],
            }),
          ],
        }),
      ],
    });
    children.push(table);
    children.push(new Paragraph({ text: "", spacing: { after: 200 } }));
  });

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `Kartu_Soal_${subjectName.replace(/\s+/g, "_")}.docx`);
}

export function exportQuestionsToExcel(questions: Question[], filename = "Bank_Soal_SMART_CBT_PRO") {
  const rows = questions.map((q, idx) => {
    const optMap = new Map(q.options.map((o) => [o.optionKey, o.optionText]));
    return {
      No: idx + 1,
      Kode: q.code,
      Kelas: q.gradeLevel,
      Semester: q.semester,
      Materi: q.topic,
      Jenis: q.questionType,
      Kognitif: q.cognitiveLevel,
      Kesulitan: q.difficulty,
      Stimulus: q.stimulusText,
      Pertanyaan: q.promptText,
      "Opsi A": optMap.get("A") || "",
      "Opsi B": optMap.get("B") || "",
      "Opsi C": optMap.get("C") || "",
      "Opsi D": optMap.get("D") || "",
      "Opsi E": optMap.get("E") || "",
      Kunci: typeof q.answerKey === "string" ? q.answerKey : JSON.stringify(q.answerKey),
      Indikator: q.indicatorText,
      Pembahasan: q.explanation,
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Bank_Soal");
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function exportAnswerKeysToPdf(questions: Question[], title: string) {
  const doc = new jsPDF();
  doc.setFontSize(14);
  doc.text(`Kunci Jawaban & Pembahasan — ${title}`, 14, 18);

  autoTable(doc, {
    startY: 25,
    head: [["No", "Kode", "Jenis", "Kognitif", "Kunci Jawaban", "Pembahasan"]],
    body: questions.map((q, i) => [
      i + 1,
      q.code,
      q.questionType,
      q.cognitiveLevel,
      typeof q.answerKey === "string" ? q.answerKey : JSON.stringify(q.answerKey),
      q.explanation || "-",
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [11, 31, 58] },
  });

  doc.save(`Kunci_Jawaban_${title.replace(/\s+/g, "_")}.pdf`);
}

export async function exportBlueprintsToWord(blueprints: Blueprint[], subjectName: string) {
  const headerRow = new TableRow({
    children: ["No", "Materi", "Indikator Soal", "Level", "Bentuk", "Kesulitan", "Kunci"].map(
      (h) =>
        new TableCell({
          children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 18 })] })],
        })
    ),
  });

  const dataRows = blueprints.map(
    (b) =>
      new TableRow({
        children: [
          String(b.questionNumber),
          b.topic,
          b.indicator,
          b.cognitiveLevel,
          b.questionType,
          b.difficulty,
          b.answerKeySummary || "-",
        ].map(
          (val) =>
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: val, size: 18 })] })],
            })
        ),
      })
  );

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: `KISI-KISI SOAL — ${subjectName}`,
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 200 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...dataRows],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `Kisi_Kisi_${subjectName.replace(/\s+/g, "_")}.docx`);
}

export function exportBlueprintsToPdf(blueprints: Blueprint[], subjectName: string) {
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(14);
  doc.text(`Kisi-Kisi Penulisan Soal — ${subjectName}`, 14, 16);

  autoTable(doc, {
    startY: 22,
    head: [["No", "Capaian / Tujuan", "Materi", "Indikator Soal", "Kognitif", "Bentuk", "Kesulitan"]],
    body: blueprints.map((b) => [
      b.questionNumber,
      b.tpText || b.cpText || "-",
      b.topic,
      b.indicator,
      b.cognitiveLevel,
      b.questionType,
      b.difficulty,
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [11, 31, 58] },
  });

  doc.save(`Kisi_Kisi_${subjectName.replace(/\s+/g, "_")}.pdf`);
}

function sanitizeFilename(name: string): string {
  return name.trim().replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "Laporan";
}

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface ExportableStudentResult {
  studentName: string;
  username?: string;
  nisn: string;
  rawScore?: number;
  maxScore?: number;
  finalScore: number;
  correctCount: number;
  incorrectCount: number;
  pendingManualCount: number;
  isPassed: boolean;
  remedialStatus: string;
  violationCount: number;
}

export interface ExportableItemAnalysis {
  number: number;
  code: string;
  questionType: string;
  cognitiveLevel: string;
  correctCount: number;
  incorrectCount: number;
  difficultyIndex: number;
  difficultyCategory: string;
  discriminationIndex: number | null;
}

export function exportExamResultsToExcel(examTitle: string, results: ExportableStudentResult[]) {
  const rows = results.map((r, idx) => ({
    No: idx + 1,
    "Nama Siswa": r.studentName,
    Username: r.username || "-",
    NISN: r.nisn || "-",
    "Skor Mentah": r.rawScore !== undefined && r.maxScore !== undefined ? `${r.rawScore} / ${r.maxScore}` : "-",
    "Nilai Akhir": r.finalScore,
    Benar: r.correctCount,
    Salah: r.incorrectCount,
    "Menunggu Koreksi": r.pendingManualCount,
    Status: r.isPassed ? "TUNTAS" : "BELUM TUNTAS",
    Remedial: r.remedialStatus,
    Pelanggaran: r.violationCount,
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Hasil_Ujian");
  XLSX.writeFile(wb, `Hasil_${sanitizeFilename(examTitle)}.xlsx`);
}

export function exportExamResultsToCsv(examTitle: string, results: ExportableStudentResult[]) {
  const headers = [
    "No",
    "Nama Siswa",
    "Username",
    "NISN",
    "Skor Mentah",
    "Skor Maksimal",
    "Nilai Akhir",
    "Benar",
    "Salah",
    "Menunggu Koreksi",
    "Status",
    "Remedial",
    "Pelanggaran",
  ];

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...results.map((r, idx) =>
      [
        idx + 1,
        r.studentName,
        r.username || "-",
        r.nisn || "-",
        r.rawScore ?? "",
        r.maxScore ?? "",
        r.finalScore,
        r.correctCount,
        r.incorrectCount,
        r.pendingManualCount,
        r.isPassed ? "TUNTAS" : "BELUM TUNTAS",
        r.remedialStatus,
        r.violationCount,
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  downloadBlob(blob, `Laporan_Nilai_${sanitizeFilename(examTitle)}.csv`);
}

export function exportExamResultsToPdf(
  examTitle: string,
  summary: {
    totalParticipants?: number;
    avgScore: number;
    maxScore: number;
    minScore: number;
    passRate: number;
    passCount?: number;
    failCount?: number;
  },
  results: ExportableStudentResult[],
  itemAnalysis?: ExportableItemAnalysis[],
  passingScore?: number
) {
  const doc = new jsPDF();
  const exportedAt = new Date().toLocaleString("id-ID");

  doc.setFontSize(14);
  doc.text(`Laporan Hasil Ujian — ${examTitle}`, 14, 18);

  doc.setFontSize(9);
  doc.setTextColor(90, 100, 115);
  doc.text(`Diekspor pada: ${exportedAt}${passingScore !== undefined ? `  |  KKM: ${passingScore}` : ""}`, 14, 24);

  doc.setFontSize(10);
  doc.setTextColor(20, 30, 45);
  doc.text(
    `Peserta: ${summary.totalParticipants ?? results.length}  |  Rata-rata: ${summary.avgScore}  |  Tertinggi: ${summary.maxScore}  |  Terendah: ${summary.minScore}  |  Ketuntasan: ${summary.passRate}%`,
    14,
    31
  );

  autoTable(doc, {
    startY: 37,
    head: [["No", "Nama Peserta", "NISN", "Skor", "Nilai", "B / S", "Status", "Remedial", "Pelanggaran"]],
    body: results.map((r, i) => [
      i + 1,
      r.studentName,
      r.nisn || "-",
      r.rawScore !== undefined && r.maxScore !== undefined ? `${r.rawScore}/${r.maxScore}` : "-",
      r.finalScore,
      `${r.correctCount}/${r.incorrectCount}`,
      r.isPassed ? "Tuntas" : "Remedial",
      r.remedialStatus || "-",
      `${r.violationCount}x`,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [11, 31, 58] },
  });

  if (itemAnalysis && itemAnalysis.length > 0) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 120;
    const nextY = finalY > 220 ? (doc.addPage(), 18) : finalY + 12;

    doc.setFontSize(12);
    doc.text("Ringkasan Analisis Butir Soal", 14, nextY);

    autoTable(doc, {
      startY: nextY + 5,
      head: [["No", "Kode", "Jenis", "Kognitif", "Benar", "Salah", "Kesukaran (p)", "Daya Pembeda (D)"]],
      body: itemAnalysis.map((item) => [
        item.number,
        item.code,
        item.questionType,
        item.cognitiveLevel,
        item.correctCount,
        item.incorrectCount,
        `${item.difficultyIndex} (${item.difficultyCategory})`,
        item.discriminationIndex !== null ? item.discriminationIndex : "Data < 2",
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [11, 31, 58] },
    });
  }

  doc.save(`Laporan_Nilai_${sanitizeFilename(examTitle)}.pdf`);
}
