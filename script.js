
const canvas = document.getElementById("canvas");
const pageTabs = document.getElementById("pageTabs");
const features = document.querySelector(".features");

const STORAGE_KEY = "my-organizer-data-v4";

let pages = [{ name: "Page 1", html: "" }];
let currentPage = 0;
let selectedElement = null;
let history = [];
let historyIndex = -1;
let saveTimer;
let savedRange = null;

const resizeButton = document.createElement("button");
resizeButton.className = "resize-control";
resizeButton.textContent = "Resize";
resizeButton.style.display = "none";

const resizePanel = document.createElement("div");
resizePanel.className = "resize-panel";

resizePanel.innerHTML = `
    <label>W <input type="range" min="30" max="780" value="150" id="resizeWidth"></label>
    <label>H <input type="range" min="25" max="380" value="100" id="resizeHeight"></label>
    <button type="button" id="closeResize">Done</button>
`;

canvas.appendChild(resizeButton);
canvas.appendChild(resizePanel);

const widthSlider = resizePanel.querySelector("#resizeWidth");
const heightSlider = resizePanel.querySelector("#resizeHeight");

const toolbar = document.createElement("div");
toolbar.className = "organizer-toolbar";

toolbar.innerHTML = `
    <button type="button" id="undoButton">↶ Undo</button>
    <button type="button" id="redoButton">↷ Redo</button>
    <button type="button" id="boldButton"><b>B</b></button>
    <button type="button" id="italicButton"><i>I</i></button>
    <button type="button" id="underlineButton"><u>U</u></button>
    <select id="fontSize">
        <option value="">Font Size</option>
        <option value="2">Small</option>
        <option value="3">Normal</option>
        <option value="5">Large</option>
        <option value="7">Extra Large</option>
    </select>
    <select id="fontColor">
        <option value="">Text Color</option>
        <option value="black">Black</option>
        <option value="red">Red</option>
        <option value="blue">Blue</option>
        <option value="green">Green</option>
        <option value="purple">Purple</option>
        <option value="deepskyblue">DeepSkyBlue</option>
        <option value="orange">Orange</option>
    </select>
    <button type="button" id="duplicateButton">Duplicate</button>
`;

features.insertAdjacentElement("afterend", toolbar);

const toolbarStyle = document.createElement("style");

toolbarStyle.textContent = `
.organizer-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin: 10px 18px;
}

.organizer-toolbar button,
.organizer-toolbar select {
    background: lavender;
    color: deepskyblue;
    border: 1px solid deepskyblue;
    border-radius: 6px;
    padding: 6px 9px;
    font-size: 12px;
    cursor: pointer;
}

.organizer-toolbar button:hover,
.organizer-toolbar select:hover {
    background: whitesmoke;
}

.organizer-toolbar button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

@media (max-width: 600px) {
    .organizer-toolbar {
        margin: 8px;
        gap: 5px;
    }

    .organizer-toolbar button,
    .organizer-toolbar select {
        padding: 6px;
        font-size: 11px;
    }
}
`;

document.head.appendChild(toolbarStyle);

document.addEventListener("selectionchange", function() {
    const selection = window.getSelection();

    if (
        selectedElement &&
        selection &&
        selection.rangeCount > 0 &&
        !selection.isCollapsed
    ) {
        const range = selection.getRangeAt(0);

        if (selectedElement.contains(range.commonAncestorContainer)) {
            savedRange = range.cloneRange();
        }
    }
});

function syncCurrentPage() {
    pages[currentPage].html = Array.from(
        canvas.querySelectorAll(".element")
    ).map(element => element.outerHTML).join("");
}

function getState() {
    syncCurrentPage();

    return JSON.stringify({
        pages: pages.map(page => ({
            name: page.name,
            html: page.html
        })),
        currentPage
    });
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, getState());
    } catch (error) {
        console.log("Save error:", error);
    }
}

function commitChange() {
    const state = getState();

    if (history[historyIndex] === state) return;

    history = history.slice(0, historyIndex + 1);
    history.push(state);

    if (history.length > 50) {
        history.shift();
    }

    historyIndex = history.length - 1;

    saveData();
    updateHistoryButtons();
}

function updateHistoryButtons() {
    document.getElementById("undoButton").disabled = historyIndex <= 0;

    document.getElementById("redoButton").disabled =
        historyIndex >= history.length - 1;
}

function restoreState(state) {
    const data = JSON.parse(state);

    pages = data.pages;
    currentPage = data.currentPage;

    if (currentPage >= pages.length) {
        currentPage = 0;
    }

    renderPage();
    saveData();
}

function undo() {
    if (historyIndex <= 0) return;

    historyIndex--;
    restoreState(history[historyIndex]);
    updateHistoryButtons();
}

function redo() {
    if (historyIndex >= history.length - 1) return;

    historyIndex++;
    restoreState(history[historyIndex]);
    updateHistoryButtons();
}

function scheduleSave() {
    clearTimeout(saveTimer);

    saveTimer = setTimeout(() => {
        commitChange();
    }, 700);
}

function renderPage() {
    selectedElement = null;
    savedRange = null;

    canvas.querySelectorAll(".element").forEach(element => {
        element.remove();
    });

    const container = document.createElement("div");
    container.innerHTML = pages[currentPage].html || "";

    Array.from(container.children).forEach(element => {
        canvas.appendChild(element);
        makeDraggable(element);
    });

    canvas.appendChild(resizeButton);
    canvas.appendChild(resizePanel);

    resizeButton.style.display = "none";
    resizePanel.classList.remove("show");

    updatePageTabs();
    updatePlaceholder();
}

function updatePlaceholder() {
    const placeholder = document.getElementById("placeholder");

    placeholder.style.display =
        canvas.querySelectorAll(".element").length === 0
            ? "block"
            : "none";
}

function updatePageTabs() {
    pageTabs.innerHTML = "";

    pages.forEach((page, index) => {
        const tab = document.createElement("button");

        tab.className = "page-tab";
        tab.textContent = page.name;

        if (index === currentPage) {
            tab.classList.add("active");
        }

        tab.onclick = () => showPage(index);

        pageTabs.appendChild(tab);
    });
}

function showPage(index) {
    if (index < 0 || index >= pages.length) return;

    syncCurrentPage();
    currentPage = index;

    renderPage();
    saveData();
}

function addPage() {
    syncCurrentPage();

    pages.push({
        name: "Page " + (pages.length + 1),
        html: ""
    });

    currentPage = pages.length - 1;

    renderPage();
    commitChange();
}

function renamePage() {
    const newName = prompt("Enter the new page name:");

    if (newName && newName.trim() !== "") {
        pages[currentPage].name = newName.trim();

        updatePageTabs();
        commitChange();
    }
}

function deletePage() {
    if (pages.length === 1) {
        alert("You must have at least one page.");
        return;
    }

    if (!confirm("Are you sure you want to delete this page?")) return;

    pages.splice(currentPage, 1);

    if (currentPage >= pages.length) {
        currentPage = pages.length - 1;
    }

    renderPage();
    commitChange();
}

function findFreePosition(width, height) {
    const maxWidth = canvas.clientWidth;
    const maxHeight = canvas.clientHeight;

    for (let y = 20; y < maxHeight - height; y += 30) {
        for (let x = 20; x < maxWidth - width; x += 30) {
            const overlaps = Array.from(
                canvas.querySelectorAll(".element")
            ).some(element => {
                const left = parseFloat(element.style.left) || 0;
                const top = parseFloat(element.style.top) || 0;

                return (
                    x < left + element.offsetWidth &&
                    x + width > left &&
                    y < top + element.offsetHeight &&
                    y + height > top
                );
            });

            if (!overlaps) return { x, y };
        }
    }

    return { x: 20, y: 20 };
}

function registerElement(element) {
    element.classList.add("element");
    canvas.appendChild(element);

    const position = findFreePosition(
        element.offsetWidth,
        element.offsetHeight
    );

    element.style.left = position.x + "px";
    element.style.top = position.y + "px";

    makeDraggable(element);
    selectElement(element);

    updatePlaceholder();
    commitChange();
}

function addText() {
    const text = document.createElement("div");

    text.className = "text-element";
    text.contentEditable = "true";
    text.dataset.placeholder = "Write something...";
    text.textContent = "";

    registerElement(text);
    text.focus();
}

function addImage(event) {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Please select an image file.");
        event.target.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = function(e) {
        const image = document.createElement("img");

        image.src = e.target.result;
        image.className = "image-element";

        image.onload = function() {
            registerElement(image);
        };
    };

    reader.readAsDataURL(file);
    event.target.value = "";
}

function addTable() {
    const rows = parseInt(prompt("How many rows?"));
    const columns = parseInt(prompt("How many columns?"));

    if (
        !Number.isInteger(rows) ||
        !Number.isInteger(columns) ||
        rows < 1 ||
        columns < 1 ||
        rows > 15 ||
        columns > 10
    ) {
        alert("Enter between 1 and 15 rows and between 1 and 10 columns.");
        return;
    }

    const table = document.createElement("table");
    table.className = "table-element";

    for (let i = 0; i < rows; i++) {
        const row = document.createElement("tr");

        for (let j = 0; j < columns; j++) {
            const cell = document.createElement("td");

            cell.contentEditable = "true";
            cell.textContent = "Text";

            row.appendChild(cell);
        }

        table.appendChild(row);
    }

    registerElement(table);
}

function selectElement(element) {
    if (selectedElement) {
        selectedElement.classList.remove("selected");
    }

    selectedElement = element;
    savedRange = null;

    selectedElement.classList.add("selected");

    resizeButton.style.display = "block";
    resizePanel.classList.remove("show");

    widthSlider.value = Math.min(
        780,
        Math.max(30, selectedElement.offsetWidth)
    );

    heightSlider.value = Math.min(
        380,
        Math.max(25, selectedElement.offsetHeight)
    );
}

function makeDraggable(element) {
    element.addEventListener("input", scheduleSave);

    element.addEventListener("pointerdown", function(event) {
        if (event.button !== 0) return;

        const isText = element.classList.contains("text-element");
        const isTable = element.classList.contains("table-element");

        if (event.target.isContentEditable) {
            const rect = element.getBoundingClientRect();
            const edge = 12;

            const nearEdge =
                event.clientX <= rect.left + edge ||
                event.clientX >= rect.right - edge ||
                event.clientY <= rect.top + edge ||
                event.clientY >= rect.bottom - edge;

            if ((isText || isTable) && !nearEdge) {
                selectElement(element);
                return;
            }
        }

        selectElement(element);
        event.preventDefault();

        const canvasRect = canvas.getBoundingClientRect();
        const elementRect = element.getBoundingClientRect();

        const startX = event.clientX;
        const startY = event.clientY;

        const originalLeft = elementRect.left - canvasRect.left;
        const originalTop = elementRect.top - canvasRect.top;

        element.setPointerCapture(event.pointerId);

        function moveElement(moveEvent) {
            let newLeft = originalLeft + moveEvent.clientX - startX;
            let newTop = originalTop + moveEvent.clientY - startY;

            newLeft = Math.max(0, Math.min(
                newLeft,
                canvas.clientWidth - element.offsetWidth
            ));

            newTop = Math.max(0, Math.min(
                newTop,
                canvas.clientHeight - element.offsetHeight
            ));

            element.style.left = newLeft + "px";
            element.style.top = newTop + "px";
        }

        function stopMoving() {
            element.removeEventListener("pointermove", moveElement);
            element.removeEventListener("pointerup", stopMoving);
            element.removeEventListener("pointercancel", stopMoving);

            commitChange();
        }

        element.addEventListener("pointermove", moveElement);
        element.addEventListener("pointerup", stopMoving);
        element.addEventListener("pointercancel", stopMoving);
    });
}

function deleteSelected() {
    if (!selectedElement) {
        alert("Select an element first.");
        return;
    }

    selectedElement.remove();
    selectedElement = null;
    savedRange = null;

    resizeButton.style.display = "none";
    resizePanel.classList.remove("show");

    updatePlaceholder();
    commitChange();
}

function duplicateSelected() {
    if (!selectedElement) {
        alert("Select an element first.");
        return;
    }

    const copy = selectedElement.cloneNode(true);

    copy.classList.remove("selected");

    const left = parseFloat(selectedElement.style.left) || 0;
    const top = parseFloat(selectedElement.style.top) || 0;

    copy.style.left = Math.min(
        canvas.clientWidth - copy.offsetWidth,
        left + 20
    ) + "px";

    copy.style.top = Math.min(
        canvas.clientHeight - copy.offsetHeight,
        top + 20
    ) + "px";

    canvas.appendChild(copy);

    makeDraggable(copy);
    selectElement(copy);

    commitChange();
}

function formatText(command, value = null) {
    if (!selectedElement) {
        alert("Select a text box or table first.");
        return;
    }

    if (
        !selectedElement.classList.contains("text-element") &&
        !selectedElement.classList.contains("table-element")
    ) {
        alert("Text formatting works on text boxes and table cells.");
        return;
    }

    if (!savedRange) {
        alert("Highlight some text first.");
        return;
    }

    const selection = window.getSelection();

    selectedElement.focus();

    selection.removeAllRanges();
    selection.addRange(savedRange);

    document.execCommand("styleWithCSS", false, true);
    document.execCommand(command, false, value);

    savedRange = selection.rangeCount > 0
        ? selection.getRangeAt(0).cloneRange()
        : null;

    scheduleSave();
}

document.getElementById("undoButton").onclick = undo;
document.getElementById("redoButton").onclick = redo;

document.getElementById("boldButton").onclick = () => {
    formatText("bold");
};

document.getElementById("italicButton").onclick = () => {
    formatText("italic");
};

document.getElementById("underlineButton").onclick = () => {
    formatText("underline");
};

document.getElementById("fontColor").onchange = event => {
    if (event.target.value) {
        formatText("foreColor", event.target.value);
    }
};

document.getElementById("fontSize").onchange = event => {
    if (event.target.value) {
        formatText("fontSize", event.target.value);
    }
};

document.getElementById("duplicateButton").onclick = duplicateSelected;

toolbar.addEventListener("pointerdown", event => {
    if (event.target.closest("button")) {
        event.preventDefault();
    }
});

resizeButton.addEventListener("click", function(event) {
    event.stopPropagation();
    resizePanel.classList.toggle("show");
});

resizePanel.addEventListener("pointerdown", function(event) {
    event.stopPropagation();
});

document.getElementById("closeResize").onclick = function() {
    resizePanel.classList.remove("show");
};

widthSlider.addEventListener("input", function() {
    if (!selectedElement) return;

    selectedElement.style.width = widthSlider.value + "px";
});

heightSlider.addEventListener("input", function() {
    if (!selectedElement) return;

    selectedElement.style.height = heightSlider.value + "px";
});

widthSlider.addEventListener("change", commitChange);
heightSlider.addEventListener("change", commitChange);

canvas.addEventListener("click", function(event) {
    if (event.target === canvas || event.target.id === "placeholder") {
        if (selectedElement) {
            selectedElement.classList.remove("selected");
        }

        selectedElement = null;
        savedRange = null;

        resizeButton.style.display = "none";
        resizePanel.classList.remove("show");
    }
});

function downloadDesign() {
    if (typeof html2canvas === "undefined") {
        alert("Download library could not load. Check your internet connection.");
        return;
    }

    if (selectedElement) {
        selectedElement.classList.remove("selected");
    }

    resizeButton.style.display = "none";
    resizePanel.classList.remove("show");

    html2canvas(canvas, {
        backgroundColor: "#ffffff",
        scale: 2,
        ignoreElements: element =>
            element.classList.contains("resize-control") ||
            element.classList.contains("resize-panel")
    }).then(image => {
        const link = document.createElement("a");

        link.download = pages[currentPage].name + ".png";
        link.href = image.toDataURL("image/png");
        link.click();

        if (selectedElement) {
            selectedElement.classList.add("selected");
            resizeButton.style.display = "block";
        }
    }).catch(() => {
        alert("Could not download the page.");

        if (selectedElement) {
            selectedElement.classList.add("selected");
            resizeButton.style.display = "block";
        }
    });
}

function loadSavedData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) {
            const data = JSON.parse(saved);

            if (Array.isArray(data.pages) && data.pages.length > 0) {
                pages = data.pages;
                currentPage = Math.min(
                    data.currentPage || 0,
                    pages.length - 1
                );
            }
        }
    } catch (error) {
        console.log("Could not load saved data:", error);
    }
}

loadSavedData();
renderPage();
commitChange();
