import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_PRODUCTS, INITIAL_ORDERS } from './initialData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.join(__dirname, 'database.json');

// Bazani xotiraga yuklash yoki boshlang'ich ma'lumotlar bilan yaratish
function readDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      const data = JSON.parse(content);
      return {
        products: Array.isArray(data.products) ? data.products : INITIAL_PRODUCTS,
        orders: Array.isArray(data.orders) ? data.orders : INITIAL_ORDERS
      };
    }
  } catch (err) {
    console.error("Ma'lumotlar bazasini o'qishda xatolik:", err.message);
  }

  // Fayl yo'q bo'lsa yoki xato bo'lsa boshlang'ich ma'lumotlarni yozish
  const initial = {
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    createdAt: new Date().toISOString()
  };
  writeDb(initial);
  return initial;
}

function writeDb(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error("Ma'lumotlar bazasiga yozishda xatolik:", err.message);
    return false;
  }
}

export const db = {
  // Mahsulotlar amallari
  getProducts() {
    return readDb().products;
  },

  getProductById(id) {
    const products = readDb().products;
    return products.find(p => p.id === id) || null;
  },

  updateProduct(id, updates) {
    const data = readDb();
    const idx = data.products.findIndex(p => p.id === id);
    if (idx === -1) return null;

    data.products[idx] = { ...data.products[idx], ...updates };
    writeDb(data);
    return data.products[idx];
  },

  addProduct(newProduct) {
    const data = readDb();
    const product = {
      id: newProduct.id || `qurt-${Date.now()}`,
      ...newProduct
    };
    data.products.push(product);
    writeDb(data);
    return product;
  },

  // Buyurtmalar amallari
  getOrders() {
    return readDb().orders;
  },

  getOrderById(id) {
    const orders = readDb().orders;
    return orders.find(o => o.id === id) || null;
  },

  addOrder(orderData) {
    const data = readDb();
    const newOrder = {
      id: orderData.id || `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: orderData.createdAt || new Date().toISOString(),
      shopName: orderData.shopName || "Noma'lum do'kon",
      contactPerson: orderData.contactPerson || "",
      phone: orderData.phone || "",
      address: orderData.address || "",
      location: orderData.location || null,
      items: orderData.items || [],
      summaryText: orderData.summaryText || "",
      totalSum: orderData.totalSum || 0,
      paymentMethod: orderData.paymentMethod || "Naqd pul",
      comment: orderData.comment || "",
      status: orderData.status || "yangi"
    };

    // Eng yangi buyurtmani boshiga qo'shamiz
    data.orders.unshift(newOrder);
    writeDb(data);
    return newOrder;
  },

  updateOrderStatus(id, newStatus) {
    const data = readDb();
    const order = data.orders.find(o => o.id === id);
    if (!order) return null;

    order.status = newStatus;
    order.updatedAt = new Date().toISOString();
    writeDb(data);
    return order;
  },

  deleteOrder(id) {
    const data = readDb();
    const initialLen = data.orders.length;
    data.orders = data.orders.filter(o => o.id !== id);
    if (data.orders.length === initialLen) return false;

    writeDb(data);
    return true;
  },

  clearAllOrders() {
    const data = readDb();
    data.orders = [];
    writeDb(data);
    return true;
  }
};

