/**
 * Fixed list of departments. The spreadsheet's free-text "Dept" column is
 * replaced with a dropdown so a department is always spelled the same way,
 * which is what makes "how much is this department borrowing?" answerable.
 */
export const DEPARTMENTS = [
  "Athletics",
  "Business",
  "Community & Continuing Education",
  "Engineering Technology",
  "Facilities",
  "Health Sciences",
  "Information Technology",
  "Liberal Arts",
  "Media Studies",
  "Nursing",
  "Skilled Trades",
  "Student Services",
] as const;

export type Department = (typeof DEPARTMENTS)[number];
