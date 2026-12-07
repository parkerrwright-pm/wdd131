const currentYear = document.querySelector("#current-year");

if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
}

const articleList = document.querySelector("#article-list");
const articleTitle = document.querySelector("#article-title");
const articleContent = document.querySelector("#article-content");

function displayArticleList() {
    articles.forEach((article) => {
        const card = document.createElement("article");
        card.classList.add("card");

        const heading = document.createElement("h3");
        const link = document.createElement("a");
        link.href = `article.html?id=${encodeURIComponent(article.id)}`;
        link.textContent = article.title;

        const summary = document.createElement("p");
        summary.textContent = article.summary;

        heading.appendChild(link);
        card.append(heading, summary);
        articleList.appendChild(card);
    });
}

function addArticleLinks(element, text) {
    const links = /\[([^\]]+)\]\(([^\s)]+)\)/g;
    let position = 0;
    for (const match of text.matchAll(links)) {
        element.append(document.createTextNode(text.slice(position, match.index)));
        const url = new URL(match[2], window.location.href);
        if (url.protocol === "https:" || url.protocol === "http:") {
            const link = document.createElement("a");
            link.textContent = match[1];
            link.href = url.href;
            element.append(link);
        } else {
            element.append(document.createTextNode(match[1]));
        }
        position = match.index + match[0].length;
    }
    element.append(document.createTextNode(text.slice(position)));
}

function displayMarkdown(markdown) {
    const blocks = markdown.replace(/\r\n/g, "\n")
        .replace(/^(#{1,3} [^\n]*)$/gm, "\n\n$1\n\n")
        .trim()
        .split(/\n\s*\n/);

    // The page already displays the article title as its h1.
    if (blocks[0].startsWith("# ")) {
        blocks.shift();
    }

    articleContent.replaceChildren();

    blocks.forEach((block) => {
        if (block.startsWith("## ")) {
            const heading = document.createElement("h2");
            heading.textContent = block.slice(3);
            articleContent.appendChild(heading);
        } else if (block.startsWith("### ")) {
            const heading = document.createElement("h3");
            heading.textContent = block.slice(4);
            articleContent.appendChild(heading);
        } else if (block.startsWith("- ")) {
            const previous = articleContent.lastElementChild;
            const list = previous && previous.tagName === "UL"
                ? previous
                : document.createElement("ul");

            block.split(/\r?\n/).forEach((line) => {
                const item = document.createElement("li");
                addArticleLinks(item, line.replace(/^- /, ""));
                list.appendChild(item);
            });

            if (list !== previous) {
                articleContent.appendChild(list);
            }
        } else {
            const paragraph = document.createElement("p");
            addArticleLinks(paragraph, block);
            paragraph.style.whiteSpace = "pre-line";
            articleContent.appendChild(paragraph);
        }
    });
}

async function displayArticle() {
    const id = new URLSearchParams(window.location.search).get("id");
    const article = articles.find((item) => item.id === id);

    if (!article) {
        articleContent.textContent = "Article not found. Return to the Knowledge Library.";
        return;
    }

    articleTitle.textContent = article.title;
    document.title = `${article.title} | Macro Plate Knowledge Hub`;

    try {
        const markdown = await loadArticleMarkdown(article);
        displayMarkdown(markdown);
    } catch (error) {
        console.error(error);
        articleContent.textContent = "The article could not be loaded. Please try again.";
    }
}

if (articleList) {
    displayArticleList();
}

if (articleTitle && articleContent) {
    displayArticle();
}