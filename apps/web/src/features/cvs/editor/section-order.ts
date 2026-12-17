import { type CvData, type CvSection, isSectionFilled, orderedSections } from '@europass/shared';

/** Swaps a section with its neighbour. Returns the same order when it is already at the end. */
export function moveSection(data: CvData, section: CvSection, step: -1 | 1): CvSection[] {
  const order = orderedSections(data);
  const from = order.indexOf(section);
  const neighbour = order[from + step];
  if (!neighbour) return order;
  return order.with(from, neighbour).with(from + step, section);
}

export function toggleHidden(data: CvData, section: CvSection): CvSection[] {
  const { hidden } = data.layout;
  return hidden.includes(section)
    ? hidden.filter((item) => item !== section)
    : [...hidden, section];
}

export function sectionCount(data: CvData, section: CvSection): number {
  if (section === 'summary') return isSectionFilled(data, section) ? 1 : 0;
  return data[section].length;
}
