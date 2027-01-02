import { printFrom } from "./prints";
/* Services: work a shop does for you, next to the products it sells. Printing is the first.
   To add one, give it a line here and a page of its own. It shows on Home, in Categories and in search once a shop in the Corner offers it. */
export type Service = { key: string; name: string; text: string; href: string; icon: string; price: string };
const LIST: { key: string; words: RegExp; find: (cornerId: number) => Service | null }[] = [
  { key: "print", words: /\b(print\w*|xerox|photo ?cop\w*|photostat|pdf|documents?|a[345]|lamina\w*|spiral|binding)\b/i, find: (c) => { const n = printFrom(c); return n === null ? null : { key: "print", name: "Print", text: "Send a PDF or photos. A shop near you prints them and your Runner brings them.", href: "/print", icon: "print", price: `From ₹${n} a page` }; } },
];
export const servicesIn = (cornerId: number, q?: string) => LIST.filter((s) => q === undefined || s.words.test(q)).flatMap((s) => s.find(cornerId) ?? []);
