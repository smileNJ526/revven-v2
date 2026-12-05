// Stub for jspdf — blocked by security policy in this environment.
// PDF export features will not work until jspdf is available.
class jsPDF {
  constructor(_options?: unknown) {}
  text(_text: string, _x: number, _y: number) { return this; }
  addPage() { return this; }
  save(_filename: string) {
    console.warn("jsPDF is not available in this environment. PDF export is disabled.");
  }
  html(_element: HTMLElement, _options?: unknown) {
    return Promise.resolve(this);
  }
  output(_type: string) { return ""; }
  addImage(..._args: unknown[]) { return this; }
  setFontSize(_size: number) { return this; }
  setFont(_font: string, _style?: string) { return this; }
  setTextColor(..._args: unknown[]) { return this; }
  setDrawColor(..._args: unknown[]) { return this; }
  setFillColor(..._args: unknown[]) { return this; }
  rect(..._args: unknown[]) { return this; }
  line(..._args: unknown[]) { return this; }
  internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
  getStringUnitWidth(_text: string) { return 0; }
  splitTextToSize(_text: string, _maxWidth: number) { return [_text]; }
  setPage(_page: number) { return this; }
  getNumberOfPages() { return 1; }
}

export { jsPDF };
export default jsPDF;
