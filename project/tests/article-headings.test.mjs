import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

class Element {
    constructor(tagName) {
        this.tagName = tagName.toUpperCase();
        this.children = [];
        this.style = {};
        this.textContent = "";
    }

    append(...children) { this.children.push(...children); }
    appendChild(child) { this.children.push(child); }
    replaceChildren() { this.children = []; }
    get lastElementChild() { return this.children.at(-1); }
}

test("Markdown renders headings, paragraphs, and lists separately", async () => {
    const content = new Element("div");
    const document = {
        querySelector: selector => selector === "#article-content" ? content : null,
        createElement: tag => new Element(tag),
        createTextNode: text => ({ textContent: text })
    };
    const script = await readFile(new URL("../scripts/main.js", import.meta.url), "utf8");
    const context = { document };
    runInNewContext(script, context);

    context.displayMarkdown([
        "# Title",
        "## Section",
        "Paragraph.",
        "### Subsection",
        "Another paragraph.",
        "",
        "- First item",
        "- Second item"
    ].join("\r\n"));

    assert.deepEqual(content.children.map(node => node.tagName), ["H2", "P", "H3", "P", "UL"]);
    assert.equal(content.children[0].textContent, "Section");
    assert.equal(content.children[1].children[0].textContent, "Paragraph.");
    assert.equal(content.children[2].textContent, "Subsection");
    assert.equal(content.children[3].children[0].textContent, "Another paragraph.");
    assert.deepEqual(content.children[4].children.map(item => [item.tagName, item.children[0].textContent]), [
        ["LI", "First item"],
        ["LI", "Second item"]
    ]);
});
