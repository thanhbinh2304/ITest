import seedrandom from 'seedrandom';

export class ExamShuffleHelper {
  /**
   * Trả về array các đề đã được đảo theo từng mã.
   * examCodes[0] → giữ nguyên thứ tự gốc (mã mặc định)
   * examCodes[1..n] → shuffle theo seed = examCode
   */
  static generateExamVariants(parts: any[], examCodes: string[]): { examCode: string; parts: any[] }[] {
    return examCodes.map((examCode, index) => {
      if (index === 0) {
        // Mã đầu tiên: giữ nguyên thứ tự gốc
        return { examCode, parts: this.cloneParts(parts) };
      }

      // Các mã còn lại: shuffle theo seed = examCode
      const shuffled = this.cloneParts(parts);
      this.shuffleExam(shuffled, examCode);
      return { examCode, parts: shuffled };
    });
  }

  /**
   * Đề của một mã cụ thể, khớp với generateExamVariants: mã đầu tiên giữ thứ tự gốc,
   * các mã khác đảo theo seed = mã đề. Dùng khi vào lại / tải lại trang.
   */
  static variantFor(parts: any[], examCodes: string[] | undefined, examCode: string): any[] {
    const cloned = this.cloneParts(parts);
    if (Array.isArray(examCodes) && examCodes[0] === examCode) return cloned;
    return this.shuffleExam(cloned, examCode);
  }

  /**
   * Shuffle in-place theo seed (dùng cho getExamContent — 1 mã cụ thể)
   */
  static shuffleExam(parts: any[], seed: string): any[] {
    const rng = seedrandom(seed);

    this.fisherYatesShuffle(parts, rng);

    parts.forEach((part) => {
      const groups = Array.isArray(part.questionGroup) ? part.questionGroup : [];

      this.fisherYatesShuffle(groups, rng);

      groups.forEach((group: any) => {
        const questions = Array.isArray(group.questions) ? group.questions : [];
        if (questions.length === 0) return;

        group.questions.sort((a: any, b: any) => a.questionNumber - b.questionNumber);
        this.fisherYatesShuffle(group.questions, rng);
      });
    });

    return parts;
  }

  /**
   * Deep clone parts để tránh mutate data gốc
   */
  private static cloneParts(parts: any[]): any[] {
    return JSON.parse(JSON.stringify(parts));
  }

  private static fisherYatesShuffle(array: any[], rng: seedrandom.PRNG) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }
}
