export type Product = {
  id: string;
  name: string;
  itemType: "product" | "service";
  category: string;
  price: number;
  stock: number;
  sku: string;
};

export const products: Product[] = [
  { id: "p-001", name: "Espresso", itemType: "product", category: "Drinks", price: 2.5, stock: 48, sku: "DRK-ESP" },
  { id: "p-002", name: "Latte", itemType: "product", category: "Drinks", price: 4.25, stock: 35, sku: "DRK-LAT" },
  { id: "p-003", name: "Croissant", itemType: "product", category: "Food", price: 3.75, stock: 28, sku: "FOD-CRO" },
  { id: "p-004", name: "Sandwich", itemType: "product", category: "Food", price: 8.95, stock: 16, sku: "FOD-SAN" },
  { id: "p-005", name: "Phone Case", itemType: "product", category: "Retail", price: 14.99, stock: 22, sku: "RTL-CAS" },
  { id: "p-006", name: "Screen Protector", itemType: "product", category: "Retail", price: 9.99, stock: 40, sku: "RTL-SCR" },
  { id: "p-007", name: "Consultation", itemType: "service", category: "Services", price: 25, stock: 999, sku: "SRV-CON" },
  { id: "p-008", name: "Installation", itemType: "service", category: "Services", price: 39, stock: 999, sku: "SRV-INS" }
];
