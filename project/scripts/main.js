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

function displayMarkdown(markdown) {
    const blocks = markdown.trim().split(/\r?\n\s*\r?\n/);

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
                item.textContent = line.replace(/^- /, "");
                list.appendChild(item);
            });

            if (list !== previous) {
                articleContent.appendChild(list);
            }
        } else {
            const paragraph = document.createElement("p");
            paragraph.textContent = block;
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
        const response = await fetch(article.file);

        if (!response.ok) {
            throw new Error(`Could not load article: ${response.status}`);
        }

        const markdown = await response.text();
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