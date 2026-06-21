export const CourseSortBy = {
  NAME: 'name'
} as const;

export type CourseSortBy = (typeof CourseSortBy)[keyof typeof CourseSortBy];
