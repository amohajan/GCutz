import { money } from "../shop-config.js";
import { h } from "./site.js";

export const productCard = (p, action) => h("article", { class: "product" },
  h("img", { src: `/images/products/${p.id}.jpg`, alt: p.name, width: 760, height: 760, loading: "lazy" }),
  h("h3", {}, p.name),
  h("p", {}, p.description),
  h("div", { class: "buy" }, h("b", {}, money(p.price), p.size && h("small", {}, ` ${p.size}`)), action));
