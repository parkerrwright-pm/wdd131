const products = [
    { id: "weight-loss", name: "Weight Loss Program" },
    { id: "muscle-building", name: "Muscle Building Program" },
    { id: "weight-maintenance", name: "Weight Maintenance Program" },
    { id: "juices", name: "Juices" },
    { id: "turmeric-shots", name: "Turmeric Shots" },
    { id: "protein-breakfasts", name: "Protein Breakfasts" },
];

const productSelect = document.getElementById("product");
products.forEach(product => {
    const option = document.createElement("option");
    option.value = product.id;
    option.textContent = product.name;
    productSelect.appendChild(option);
});

