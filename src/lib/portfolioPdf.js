// HTML sheets -> A4 PDF. jsPDF cannot shape Sinhala or Tamil text (vowel signs and
// conjuncts come out broken), so each .sheet is drawn by the browser and captured
// as an image. Long sheets are split at [data-break] boundaries (table rows, blocks)
// so a row is never cut in half.

const A4 = { w: 210, h: 297 }
const MARGIN = { top: 12, bottom: 14 } // mm, for continuation pages and the footer

export async function downloadSheetsAsPdf(container, { fileName, footer = '' }) {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas-pro')])
  await Promise.all(
    ['400 16px "Noto Sans Sinhala"', '700 16px "Noto Sans Sinhala"', '400 16px "Noto Sans Tamil"', '700 16px "Noto Sans Tamil"'].map(
      (f) => document.fonts.load(f, 'අආ அஆ').catch(() => {}),
    ),
  )
  await document.fonts.ready

  container.classList.add('capturing') // drops the on-screen zoom so we capture at true size
  try {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
    let first = true
    for (const sheet of container.querySelectorAll('.sheet')) {
      const scale = 2
      const canvas = await html2canvas(sheet, { scale, backgroundColor: '#ffffff', useCORS: true, logging: false })
      const pxPerMm = canvas.width / A4.w
      const top = sheet.getBoundingClientRect().top
      const breaks = [...sheet.querySelectorAll('[data-break]')]
        .map((el) => Math.round((el.getBoundingClientRect().bottom - top) * scale))
        .sort((a, b) => a - b)

      // Stop at the last block: the sheet's min-height padding is not worth a blank page.
      const contentEnd = Math.min(canvas.height, (breaks.at(-1) || canvas.height) + 4)
      let start = 0
      let page = 0
      while (start < contentEnd - 2) {
        const offset = page === 0 ? 0 : MARGIN.top * pxPerMm
        const room = A4.h * pxPerMm - offset - MARGIN.bottom * pxPerMm
        let end = Math.min(contentEnd, start + room)
        if (end < contentEnd) {
          const fit = breaks.filter((b) => b > start + 40 && b <= end).pop()
          if (fit) end = fit
        }
        const slice = document.createElement('canvas')
        slice.width = canvas.width
        slice.height = Math.ceil(end - start)
        slice.getContext('2d').drawImage(canvas, 0, start, canvas.width, slice.height, 0, 0, canvas.width, slice.height)

        if (!first) pdf.addPage()
        first = false
        pdf.addImage(slice.toDataURL('image/jpeg', 0.88), 'JPEG', 0, offset / pxPerMm, A4.w, slice.height / pxPerMm)
        start = end
        page++
      }
    }
    const pages = pdf.getNumberOfPages()
    for (let i = 1; i <= pages; i++) {
      pdf.setPage(i)
      pdf.setFontSize(7.5)
      pdf.setTextColor(110)
      pdf.text(footer, 14, A4.h - 7)
      pdf.text(`Page ${i} of ${pages}`, A4.w - 14, A4.h - 7, { align: 'right' })
    }
    pdf.save(fileName)
  } finally {
    container.classList.remove('capturing')
  }
}
