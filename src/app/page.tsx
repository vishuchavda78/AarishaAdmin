"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";

interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  image_url: string;
  description: string;
  in_stock: boolean;
  original_price: number | null;
  created_at: string;
}

interface StoreLocation {
  id: string;
  landmark: string;
  maps_url: string;
  created_at: string;
}

type AdminSection = "catalogue" | "discounts" | "stores";

const DISCOUNT_CATEGORIES = ["all", "rings", "neckpieces", "bracelets", "earrings"];

export default function Dashboard() {
  const router = useRouter();
  const storeLandmarkInputRef = useRef<HTMLInputElement>(null);

  // Active workspace section (stays on same page)
  const [activeSection, setActiveSection] = useState<AdminSection>("catalogue");

  // State Management
  const [products, setProducts] = useState<Product[]>([]);
  const [fetching, setFetching] = useState(true);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ message: string; isError?: boolean } | null>(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [stockFilter, setStockFilter] = useState("all"); // 'all' | 'in_stock' | 'out_of_stock'

  // Modals state
  const [showFormModal, setShowFormModal] = useState(false);
  const [formMode, setFormMode] = useState<"add" | "edit">("add");
  const [currentProductId, setCurrentProductId] = useState<string | null>(null);
  
  // Delete confirm modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Add/Edit Form fields state
  const [formName, setFormName] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formCategory, setFormCategory] = useState("rings");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formInStock, setFormInStock] = useState(true);

  // Bulk Discounts state
  const [discountCategory, setDiscountCategory] = useState<string>("all");
  const [selectedDiscountIds, setSelectedDiscountIds] = useState<Set<string>>(new Set());
  const [discountPercent, setDiscountPercent] = useState<string>("");
  const [discountLoading, setDiscountLoading] = useState(false);

  // Stores state
  const [stores, setStores] = useState<StoreLocation[]>([]);
  const [storesFetching, setStoresFetching] = useState(true);
  const [storeSaving, setStoreSaving] = useState(false);
  const [storeLandmark, setStoreLandmark] = useState("");
  const [storeMapsUrl, setStoreMapsUrl] = useState("");
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);

  

  // Auto-clear notification after 5s
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Fetch products on load
  const fetchProducts = async () => {
    try {
      setFetching(true);
      const res = await fetch("/api/products");
      const data = await res.json();
      if (res.ok && data.products) {
        setProducts(data.products);
      } else {
        showNotification(data.error || "Failed to retrieve products.", true);
      }
    } catch (err) {
      console.error("Fetch products error:", err);
      showNotification("Could not communicate with server.", true);
    } finally {
      setFetching(false);
    }
  };

  // Fetch stores on load
  const fetchStores = async () => {
    try {
      setStoresFetching(true);
      const res = await fetch("/api/stores");
      const data = await res.json();
      if (res.ok && Array.isArray(data.stores)) {
        setStores(data.stores);
      } else {
        showNotification(data.error || "Failed to load stores.", true);
      }
    } catch (err) {
      console.error("Fetch stores error:", err);
      showNotification("Could not communicate with server.", true);
    } finally {
      setStoresFetching(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchStores();

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const section = params.get("section");
      if (section === "discounts" || section === "stores" || section === "catalogue") {
        setActiveSection(section);
      }
      if (params.get("action") === "add-product") {
        setFormMode("add");
        setCurrentProductId(null);
        setShowFormModal(true);
      }
    }
  }, []);

  // Utility to trigger toast notifications
  const showNotification = (message: string, isError = false) => {
    setNotification({ message, isError });
  };

  // Google Drive File ID parser for live preview
  const parsedDriveId = useMemo(() => {
    if (!formImageUrl) return null;
    const url = formImageUrl.trim();
    
    // Check sharing URL format
    const fileDMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]{25,50})[/\?]?/);
    if (fileDMatch && fileDMatch[1]) return fileDMatch[1];
    
    // Check query ID format
    const queryMatch = url.match(/[?&]id=([a-zA-Z0-9_-]{25,50})/);
    if (queryMatch && queryMatch[1]) return queryMatch[1];
    
    // Check if it's already just the file ID
    if (url.match(/^[a-zA-Z0-9_-]{25,50}$/)) return url;
    
    // Check if it is a thumbnail link and pull the ID
    if (url.startsWith("https://drive.google.com/thumbnail")) {
      const thumbMatch = url.match(/[?&]id=([a-zA-Z0-9_-]{25,50})/);
      if (thumbMatch && thumbMatch[1]) return thumbMatch[1];
    }
    
    return null;
  }, [formImageUrl]);

  // Live preview image URL construction
  const formPreviewUrl = useMemo(() => {
    if (parsedDriveId) {
      return `https://drive.google.com/thumbnail?id=${parsedDriveId}&sz=w1000`;
    }
    // Return direct thumbnail if they pasted it directly
    if (formImageUrl.trim().startsWith("https://drive.google.com/thumbnail")) {
      return formImageUrl.trim();
    }
    return "";
  }, [parsedDriveId, formImageUrl]);

  // Logout request
  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        router.push("/login");
        router.refresh();
      } else {
        showNotification("Logout failed.", true);
      }
    } catch (err) {
      console.error("Logout error:", err);
      showNotification("Error during logout.", true);
    }
  };

  // Quick Stock Status toggle directly on catalog cards
  const handleToggleStock = async (product: Product, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid triggering card events
    try {
      setLoading(true);
      const res = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ in_stock: !product.in_stock }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        // Optimistic / Local update
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, in_stock: !p.in_stock } : p))
        );
        showNotification(`Updated '${product.name}' status.`);
      } else {
        showNotification(data.error || "Failed to update stock.", true);
      }
    } catch (err) {
      console.error("Quick toggle stock error:", err);
      showNotification("Network error updating status.", true);
    } finally {
      setLoading(false);
    }
  };

  // Open Form modal in Add Mode
  const openAddModal = () => {
    setFormMode("add");
    setCurrentProductId(null);
    setFormName("");
    setFormPrice("");
    setFormCategory("rings");
    setFormImageUrl("");
    setFormDescription("");
    setFormInStock(true);
    setShowFormModal(true);
  };

  // Open Form modal in Edit Mode
  const openEditModal = (product: Product) => {
    setFormMode("edit");
    setCurrentProductId(product.id);
    setFormName(product.name);
    // If it currently has a discount, show original pre-discount price in edit form
    const editPrice = product.original_price !== null ? product.original_price : product.price;
    setFormPrice(editPrice.toString());
    const lowerCat = (product.category || "").toLowerCase();
    setFormCategory(["neckpieces", "necklaces", "necklace"].includes(lowerCat) ? "necklaces" : lowerCat);
    // Display the URL input cleanly (convert thumbnail back to direct preview link, or keep as is)
    setFormImageUrl(product.image_url);
    setFormDescription(product.description || "");
    setFormInStock(product.in_stock);
    setShowFormModal(true);
  };

  // Open Delete confirmation dialog
  const openDeleteModal = (product: Product) => {
    setProductToDelete(product);
    setShowDeleteModal(true);
  };

  // Submit Add / Edit Form
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formPrice || !formImageUrl) {
      showNotification("Please fill in all required fields.", true);
      return;
    }
    
    setLoading(true);
    const payload = {
      name: formName,
      price: parseFloat(formPrice),
      category: formCategory,
      image_url: formImageUrl,
      description: formDescription,
      in_stock: formInStock,
    };

    try {
      let res;
      if (formMode === "add") {
        res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch(`/api/products/${currentProductId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (res.ok && data.success) {
        showNotification(formMode === "add" ? "Product added successfully!" : "Product updated successfully!");
        setShowFormModal(false);
        fetchProducts(); // Refresh list
      } else {
        showNotification(data.error || "Save operation failed.", true);
      }
    } catch (err) {
      console.error("Save product error:", err);
      showNotification("Error communicating with database.", true);
    } finally {
      setLoading(false);
    }
  };

  // Delete product action
  const handleDeleteProduct = async () => {
    if (!productToDelete) return;
    setLoading(true);

    try {
      const res = await fetch(`/api/products/${productToDelete.id}`, { method: "DELETE" });
      const data = await res.json();

      if (res.ok && data.success) {
        showNotification(`Deleted product '${productToDelete.name}'.`);
        setShowDeleteModal(false);
        setProductToDelete(null);
        fetchProducts(); // Refresh list
      } else {
        showNotification(data.error || "Delete operation failed.", true);
      }
    } catch (err) {
      console.error("Delete error:", err);
      showNotification("Error deleting product.", true);
    } finally {
      setLoading(false);
    }
  };

  // Compute counts for categories (sidebar view)
  const categoryCounts = useMemo(() => {
    const counts: { [key: string]: number } = { all: products.length, rings: 0, neckpieces: 0, necklaces: 0, bracelets: 0, earrings: 0 };
    const NECKLACE_VARIANTS = ["neckpieces", "necklaces", "necklace"];
    let necklaceTotal = 0;
    products.forEach((p) => {
      const lower = (p.category || "").toLowerCase();
      if (NECKLACE_VARIANTS.includes(lower)) {
        necklaceTotal++;
      } else if (counts[lower] !== undefined) {
        counts[lower]++;
      }
    });
    counts.neckpieces = necklaceTotal;
    counts.necklaces = necklaceTotal;
    return counts;
  }, [products]);

  // Compute list filters dynamically
  const filteredProducts = useMemo(() => {
    const NECKLACE_VARIANTS = ["neckpieces", "necklaces", "necklace"];
    return products.filter((product) => {
      // 1. Search filter
      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (product.description || "").toLowerCase().includes(searchQuery.toLowerCase());
      
      // 2. Category filter
      const pCat = (product.category || "").toLowerCase();
      const sCat = selectedCategory.toLowerCase();
      const matchesCategory =
        sCat === "all" ||
        (NECKLACE_VARIANTS.includes(sCat)
          ? NECKLACE_VARIANTS.includes(pCat)
          : pCat === sCat);
        
      // 3. Stock filter
      let matchesStock = true;
      if (stockFilter === "in_stock") matchesStock = product.in_stock;
      if (stockFilter === "out_of_stock") matchesStock = !product.in_stock;

      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, searchQuery, selectedCategory, stockFilter]);

  // ── Discount helpers & handlers ──
  const discountFilteredProducts = useMemo(() => {
    if (discountCategory === "all") return products;
    const isNecklaceFilter = ["neckpieces", "necklaces", "necklace"].includes(discountCategory.toLowerCase());
    return products.filter((p) => {
      const pCat = (p.category || "").toLowerCase();
      if (isNecklaceFilter) {
        return ["neckpieces", "necklaces", "necklace"].includes(pCat);
      }
      return pCat === discountCategory.toLowerCase();
    });
  }, [products, discountCategory]);

  const allDiscountVisibleSelected = useMemo(() => {
    if (discountFilteredProducts.length === 0) return false;
    return discountFilteredProducts.every((p) => selectedDiscountIds.has(p.id));
  }, [discountFilteredProducts, selectedDiscountIds]);

  const isValidDiscountPercent = (() => {
    const percent = parseFloat(discountPercent);
    return !isNaN(percent) && percent > 0 && percent <= 100;
  })();

  const handleSelectAllDiscountToggle = () => {
    const next = new Set(selectedDiscountIds);
    if (allDiscountVisibleSelected) {
      discountFilteredProducts.forEach((p) => next.delete(p.id));
    } else {
      discountFilteredProducts.forEach((p) => next.add(p.id));
    }
    setSelectedDiscountIds(next);
  };

  const handleToggleDiscountProduct = (id: string) => {
    const next = new Set(selectedDiscountIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedDiscountIds(next);
  };

  const handleApplyDiscount = async () => {
    const percent = parseFloat(discountPercent);
    if (!isValidDiscountPercent) {
      showNotification("Discount percent must be between 1 and 100.", true);
      return;
    }
    if (selectedDiscountIds.size === 0) {
      showNotification("Select at least one product to apply a discount.", true);
      return;
    }

    const ids = Array.from(selectedDiscountIds);
    if (!confirm(`Apply ${percent}% discount to ${ids.length} product(s)?`)) return;

    setDiscountLoading(true);
    try {
      const res = await fetch("/api/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply",
          value: percent,
          productIds: ids,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showNotification(data.message);
        setDiscountPercent("");
        setSelectedDiscountIds(new Set());
        await fetchProducts();
      } else {
        showNotification(data.error || "Failed to apply discount.", true);
      }
    } catch (err) {
      console.error("Apply discount error:", err);
      showNotification("Network error applying discount.", true);
    } finally {
      setDiscountLoading(false);
    }
  };

  const handleClearDiscounts = async () => {
    const ids = Array.from(selectedDiscountIds);
    const targetText = ids.length > 0
      ? `${ids.length} selected product(s)`
      : discountCategory === "all"
        ? "all categories"
        : discountCategory;

    if (!confirm(`Clear active discounts for ${targetText}?`)) return;

    setDiscountLoading(true);
    try {
      const payload: Record<string, unknown> = { action: "clear" };
      if (ids.length > 0) {
        payload.productIds = ids;
      } else {
        payload.category = discountCategory;
      }

      const res = await fetch("/api/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showNotification(data.message);
        setSelectedDiscountIds(new Set());
        await fetchProducts();
      } else {
        showNotification(data.error || "Failed to clear discounts.", true);
      }
    } catch (err) {
      console.error("Clear discount error:", err);
      showNotification("Network error clearing discount.", true);
    } finally {
      setDiscountLoading(false);
    }
  };

  const handleClearAllDiscounts = async () => {
    if (!confirm("Clear all active discounts for every product?")) return;
    setDiscountLoading(true);
    try {
      const res = await fetch("/api/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear", category: "all" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showNotification(data.message);
        setSelectedDiscountIds(new Set());
        await fetchProducts();
      } else {
        showNotification(data.error || "Failed to clear discounts.", true);
      }
    } catch (err) {
      console.error("Clear all discount error:", err);
      showNotification("Network error clearing all discounts.", true);
    } finally {
      setDiscountLoading(false);
    }
  };

  // ── Store helpers & handlers ──
  const resetStoreForm = () => {
    setStoreLandmark("");
    setStoreMapsUrl("");
    setEditingStoreId(null);
  };

  const openAddStoreSection = () => {
    setActiveSection("stores");
    resetStoreForm();
    setTimeout(() => {
      storeLandmarkInputRef.current?.focus();
    }, 50);
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLandmark = storeLandmark.trim();
    const trimmedUrl = storeMapsUrl.trim();

    if (!trimmedLandmark) {
      showNotification("Please enter a landmark.", true);
      return;
    }
    if (!trimmedUrl) {
      showNotification("Please paste a Google Maps link.", true);
      return;
    }

    setStoreSaving(true);
    try {
      const url = editingStoreId ? `/api/stores/${editingStoreId}` : "/api/stores";
      const method = editingStoreId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ landmark: trimmedLandmark, maps_url: trimmedUrl }),
      });
      const data = await res.json();

      if (res.ok && data.success && data.store) {
        if (editingStoreId) {
          setStores((prev) => prev.map((s) => (s.id === editingStoreId ? data.store : s)));
          showNotification(`Updated store "${data.store.landmark}".`);
        } else {
          setStores((prev) => [data.store, ...prev]);
          showNotification(`Added store "${data.store.landmark}".`);
        }
        resetStoreForm();
      } else {
        showNotification(data.error || "Failed to save store.", true);
      }
    } catch (err) {
      console.error("Save store error:", err);
      showNotification("Network error while saving store.", true);
    } finally {
      setStoreSaving(false);
    }
  };

  const handleEditStore = (store: StoreLocation) => {
    setEditingStoreId(store.id);
    setStoreLandmark(store.landmark);
    setStoreMapsUrl(store.maps_url);
    storeLandmarkInputRef.current?.focus();
  };

  const handleDeleteStore = async (store: StoreLocation) => {
    if (!confirm(`Remove store "${store.landmark}"?`)) return;

    setStoreSaving(true);
    try {
      const res = await fetch(`/api/stores/${store.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok && data.success) {
        setStores((prev) => prev.filter((s) => s.id !== store.id));
        if (editingStoreId === store.id) resetStoreForm();
        showNotification(`Removed store "${store.landmark}".`);
      } else {
        showNotification(data.error || "Failed to delete store.", true);
      }
    } catch (err) {
      console.error("Delete store error:", err);
      showNotification("Network error while deleting store.", true);
    } finally {
      setStoreSaving(false);
    }
  };

  return (
    <div className={styles.layout}>
      {/* Top Header Navigation */}
      <header className={styles.header}>
        <div className={styles.brand}>
          <h1 className={styles.title}>Aarisha</h1>
          <span className={styles.badge}>Admin Panel</span>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            onClick={() => setActiveSection("discounts")}
            className={activeSection === "discounts" ? styles.headerLinkActive : styles.headerLink}
          >
            Discount products
          </button>
          <button
            type="button"
            onClick={openAddStoreSection}
            className={activeSection === "stores" ? styles.headerLinkActive : styles.headerLink}
          >
            Add store
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className={styles.headerPrimaryBtn}
          >
            Add product
          </button>
          <button type="button" onClick={handleLogout} className={styles.logoutBtn}>
            Log Out
          </button>
        </div>
      </header>

      {/* Main Panel Content Area */}
      <div className={styles.mainContainer}>
        {/* Sidebar Navigation & Filtering Controls */}
        <aside className={styles.sidebar}>
          {/* Section Routes */}
          <div className={styles.sidebarSection}>
            <span className={styles.sectionTitle}>Sections</span>
            <ul className={styles.categoryList}>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveSection("catalogue")}
                  className={activeSection === "catalogue" ? styles.categoryBtnActive : styles.categoryBtn}
                >
                  <span>Catalogue</span>
                  <span className={styles.categoryCount}>{products.length}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveSection("discounts")}
                  className={activeSection === "discounts" ? styles.categoryBtnActive : styles.categoryBtn}
                >
                  <span>Discount</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveSection("stores")}
                  className={activeSection === "stores" ? styles.categoryBtnActive : styles.categoryBtn}
                >
                  <span>Stores</span>
                  <span className={styles.categoryCount}>{stores.length}</span>
                </button>
              </li>
            </ul>
          </div>

          {activeSection === "catalogue" && (
            <>
              {/* Search */}
              <div className={styles.sidebarSection}>
                <span className={styles.sectionTitle}>Search Catalog</span>
                <div className={styles.searchWrapper}>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={styles.searchIcon}
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Type to search..."
                    className={styles.searchInput}
                  />
                </div>
              </div>

              {/* Category Tabs */}
              <div className={styles.sidebarSection}>
                <span className={styles.sectionTitle}>Filter by Category</span>
                <ul className={styles.categoryList}>
                  {["all", "rings", "neckpieces", "bracelets", "earrings"].map((cat) => (
                    <li key={cat}>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={
                          (selectedCategory === cat || (cat === "neckpieces" && selectedCategory === "necklaces"))
                            ? styles.categoryBtnActive
                            : styles.categoryBtn
                        }
                      >
                        <span style={{ textTransform: "capitalize" }}>
                          {cat === "neckpieces" ? "Neckpieces / Necklaces" : cat}
                        </span>
                        <span className={styles.categoryCount}>{categoryCounts[cat] || 0}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Stock Filter Option */}
              <div className={styles.sidebarSection}>
                <span className={styles.sectionTitle}>Stock Status</span>
                <select
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                  className={styles.selectInput}
                >
                  <option value="all">Show All Items</option>
                  <option value="in_stock">In Stock Only</option>
                  <option value="out_of_stock">Out of Stock Only</option>
                </select>
              </div>
            </>
          )}
        </aside>

        {/* Dashboard Main Workspace */}
        <main className={styles.contentArea}>
          {/* Toast / Banner Feedback */}
          {notification && (
            <div
              className={notification.isError ? styles.notificationError : styles.notification}
              role="alert"
            >
              <span>{notification.message}</span>
              <button onClick={() => setNotification(null)} className={styles.notificationClose}>
                &times;
              </button>
            </div>
          )}

          {activeSection === "catalogue" && (
            <>
              {/* Sub-header controls */}
              <section className={styles.contentHeader}>
                <div className={styles.contentTitleBlock}>
                  <h2 className={styles.contentTitle}>
                    {selectedCategory === "all"
                      ? "All Products"
                      : ["neckpieces", "necklaces", "necklace"].includes(selectedCategory.toLowerCase())
                      ? "Neckpieces / Necklaces"
                      : selectedCategory}
                  </h2>
                  <span className={styles.contentSubtitle}>
                    Showing {filteredProducts.length} of {products.length} items in inventory
                  </span>
                </div>
                <button onClick={openAddModal} className={styles.addProductBtn}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Add Product
                </button>
              </section>

          {/* Inventory Catalog Grid */}
          {fetching ? (
            <div style={{ textAlign: "center", padding: "100px 0" }}>
              <div className={styles.spinner} style={{ margin: "0 auto 20px", width: "32px", height: "32px" }} />
              <p style={{ color: "var(--text-secondary)" }}>Accessing database...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className={styles.emptyState}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <h3 className={styles.emptyTitle}>No Jewelry Items Found</h3>
              <p>Try clearing filters or click "Add Product" to create one.</p>
            </div>
          ) : (
            <div className={styles.grid}>
              {filteredProducts.map((product) => {
                const originalPriceVal = product.original_price !== null ? Number(product.original_price) : Number(product.price);
                const currentPriceVal = Number(product.price);
                const isDiscounted = originalPriceVal > currentPriceVal;
                const discountRate = isDiscounted
                  ? Math.round(((originalPriceVal - currentPriceVal) / originalPriceVal) * 100)
                  : 0;

                return (
                  <article key={product.id} className={styles.card}>
                    {/* Image Area */}
                    <div className={styles.imageWrapper}>
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className={styles.productImage}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          // Fallback placeholder image if Drive link is broken/restricted
                          (e.target as HTMLImageElement).src =
                            "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 24 24' fill='none' stroke='%23a39b94' stroke-width='1'><rect width='20' height='20' x='2' y='2' rx='2'/><circle cx='12' cy='12' r='4'/></svg>";
                        }}
                      />
                      <span className={styles.categoryTag}>{product.category}</span>
                      
                      {/* Stock Badge */}
                      <span className={product.in_stock ? styles.stockIn : styles.stockOut}>
                        {product.in_stock ? "In Stock" : "Out of Stock"}
                      </span>
                    </div>

                    {/* Description Area */}
                    <div className={styles.cardContent}>
                      <h3 className={product.name}>{product.name}</h3>
                      <p className={styles.productDescription}>
                        {product.description || "No description provided."}
                      </p>
                      
                      {/* Pricing Section */}
                      <div className={styles.priceSection}>
                        <span className={styles.priceCurrent}>₹{product.price}</span>
                        {isDiscounted && (
                          <>
                            <span className={styles.priceOriginal}>₹{product.original_price}</span>
                            <span className={styles.discountBadge}>{discountRate}% OFF</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Edit / Delete / Prominent Stock Toggle Controls */}
                    <div className={styles.cardActions}>
                      <button
                        onClick={() => openEditModal(product)}
                        className={`${styles.actionBtn} ${styles.actionEdit} ${styles.actionBtnSeparation}`}
                        disabled={loading}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" />
                        </svg>
                        Edit
                      </button>
                      <button
                        onClick={() => openDeleteModal(product)}
                        className={`${styles.actionBtn} ${styles.actionDelete} ${styles.actionBtnSeparation}`}
                        disabled={loading}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleToggleStock(product, e)}
                        className={`${styles.stockToggleBtn} ${product.in_stock ? styles.stockToggleOut : styles.stockToggleIn}`}
                        disabled={loading}
                      >
                        {product.in_stock ? "Mark Out of Stock" : "Mark In Stock"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
            </>
          )}

          {activeSection === "discounts" && (
            <>
              <section className={styles.contentHeader}>
                <div className={styles.contentTitleBlock}>
                  <h2 className={styles.contentTitle}>Bulk Discount Portal</h2>
                  <span className={styles.contentSubtitle}>
                    Apply or clear discounts for an entire category or selected products.
                  </span>
                </div>
              </section>

              <div className={styles.discountControlsRow}>
                <div className={styles.discountControlGroup}>
                  <label htmlFor="inline-discount-category" className={styles.discountControlLabel}>
                    Category
                  </label>
                  <select
                    id="inline-discount-category"
                    className={styles.selectInput}
                    value={discountCategory}
                    onChange={(e) => setDiscountCategory(e.target.value)}
                    disabled={discountLoading}
                  >
                    {DISCOUNT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === "all"
                          ? "All Products"
                          : cat === "neckpieces"
                          ? "Neckpieces / Necklaces"
                          : cat.charAt(0).toUpperCase() + cat.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.discountControlGroup}>
                  <label htmlFor="inline-discount-percent" className={styles.discountControlLabel}>
                    Discount Percent
                  </label>
                  <input
                    id="inline-discount-percent"
                    type="number"
                    className={styles.discountPercentInput}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    placeholder="15"
                    min="1"
                    max="100"
                    disabled={discountLoading}
                  />
                </div>

                <div className={styles.discountActionRow}>
                  <button
                    type="button"
                    onClick={handleApplyDiscount}
                    className={styles.discountApplyBtn}
                    disabled={discountLoading || selectedDiscountIds.size === 0 || !isValidDiscountPercent}
                  >
                    {discountLoading ? "Applying..." : "Apply Discount"}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearDiscounts}
                    className={styles.discountClearBtn}
                    disabled={discountLoading}
                  >
                    Clear Discounts
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAllDiscounts}
                    className={styles.discountClearBtn}
                    disabled={discountLoading}
                  >
                    Clear All Discounts
                  </button>
                </div>
              </div>

              {fetching ? (
                <div style={{ textAlign: "center", padding: "80px 0" }}>
                  <div className={styles.spinner} style={{ margin: "0 auto 20px", width: "32px", height: "32px" }} />
                  <p style={{ color: "var(--text-secondary)" }}>Loading products...</p>
                </div>
              ) : discountFilteredProducts.length === 0 ? (
                <div className={styles.emptyState}>
                  <h3 className={styles.emptyTitle}>No Products Found</h3>
                  <p>There are no products in this category.</p>
                </div>
              ) : (
                <>
                  <div className={styles.selectionBar}>
                    <label className={styles.selectAllRow}>
                      <input
                        type="checkbox"
                        className={styles.discountCheckbox}
                        checked={allDiscountVisibleSelected}
                        onChange={handleSelectAllDiscountToggle}
                        disabled={discountLoading}
                        aria-label="Select all visible products"
                      />
                      <span>Select all in view</span>
                    </label>
                    <span className={styles.selectionCount}>
                      {selectedDiscountIds.size} selected of {discountFilteredProducts.length}
                    </span>
                  </div>

                  <div className={styles.discountProductTable}>
                    <div className={styles.discountTableHeader}>
                      <span></span>
                      <span>Product</span>
                      <span>Category</span>
                      <span>Original Price</span>
                      <span>Current Price</span>
                    </div>
                    {discountFilteredProducts.map((product) => {
                      const originalPriceVal = product.original_price !== null
                        ? Number(product.original_price)
                        : Number(product.price);
                      const currentPriceVal = Number(product.price);
                      const isDiscounted = originalPriceVal > currentPriceVal;
                      const discountRate = isDiscounted
                        ? Math.round(((originalPriceVal - currentPriceVal) / originalPriceVal) * 100)
                        : 0;

                      return (
                        <div key={product.id} className={styles.discountTableRow}>
                          <input
                            type="checkbox"
                            id={`discount-product-${product.id}`}
                            className={styles.discountCheckbox}
                            checked={selectedDiscountIds.has(product.id)}
                            onChange={() => handleToggleDiscountProduct(product.id)}
                            disabled={discountLoading}
                            aria-label={`Select ${product.name}`}
                          />
                          <label htmlFor={`discount-product-${product.id}`} className={styles.discountProductName}>
                            {product.name}
                          </label>
                          <span className={styles.discountProductCategory}>{product.category}</span>
                          <span className={isDiscounted ? styles.priceOriginal : styles.priceNeutral}>
                            ₹{originalPriceVal}
                          </span>
                          <span className={styles.priceCurrent}>
                            ₹{currentPriceVal}
                            {isDiscounted && (
                              <span className={styles.discountBadge}>{discountRate}% OFF</span>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {activeSection === "stores" && (
            <>
              <section className={styles.contentHeader}>
                <div className={styles.contentTitleBlock}>
                  <h2 className={styles.contentTitle}>Store Locations</h2>
                  <span className={styles.contentSubtitle}>
                    Manage locations displayed under &ldquo;Find us at&rdquo; on the storefront.
                  </span>
                </div>
              </section>

              <form className={styles.storeFormCard} onSubmit={handleSaveStore}>
                <h3 className={styles.storeFormHeading}>
                  {editingStoreId ? "Edit Store" : "Add Store"}
                </h3>
                <div className={styles.storeFormGrid}>
                  <div className={styles.storeFieldGroup}>
                    <label htmlFor="store-landmark" className={styles.formLabel}>
                      Landmark
                    </label>
                    <input
                      ref={storeLandmarkInputRef}
                      id="store-landmark"
                      type="text"
                      className={styles.formInput}
                      placeholder="e.g. Near Law Garden, Ahmedabad"
                      value={storeLandmark}
                      onChange={(e) => setStoreLandmark(e.target.value)}
                      maxLength={200}
                      disabled={storeSaving}
                      required
                    />
                  </div>

                  <div className={styles.storeFieldGroup}>
                    <label htmlFor="store-maps-url" className={styles.formLabel}>
                      Google Maps Link
                    </label>
                    <input
                      id="store-maps-url"
                      type="url"
                      className={styles.formInput}
                      placeholder="https://maps.app.goo.gl/... or https://www.google.com/maps/..."
                      value={storeMapsUrl}
                      onChange={(e) => setStoreMapsUrl(e.target.value)}
                      disabled={storeSaving}
                      required
                    />
                  </div>

                  <div className={styles.storeFormActions}>
                    <button type="submit" className={styles.saveBtn} disabled={storeSaving}>
                      {storeSaving ? "Saving..." : editingStoreId ? "Save Changes" : "Add Store"}
                    </button>
                    {editingStoreId && (
                      <button
                        type="button"
                        className={styles.cancelBtn}
                        onClick={resetStoreForm}
                        disabled={storeSaving}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </form>

              {storesFetching ? (
                <div style={{ textAlign: "center", padding: "80px 0" }}>
                  <div className={styles.spinner} style={{ margin: "0 auto 20px", width: "32px", height: "32px" }} />
                  <p style={{ color: "var(--text-secondary)" }}>Loading stores...</p>
                </div>
              ) : stores.length === 0 ? (
                <div className={styles.emptyState}>
                  <h3 className={styles.emptyTitle}>No Stores Added Yet</h3>
                  <p>Add a landmark and Google Maps link above to show it under &ldquo;Find us at&rdquo;.</p>
                </div>
              ) : (
                <div className={styles.storeTableWrapper}>
                  <div className={styles.storeTableHeader}>
                    <span>Landmark</span>
                    <span>Google Maps Link</span>
                    <span style={{ textAlign: "right" }}>Actions</span>
                  </div>
                  {stores.map((store) => (
                    <div key={store.id} className={styles.storeTableRow}>
                      <span className={styles.storeLandmarkCell}>{store.landmark}</span>
                      <a
                        href={store.maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.storeMapsLink}
                      >
                        <span>{store.maps_url}</span>
                        <span aria-hidden="true">&#8599;</span>
                      </a>
                      <div className={styles.storeRowActions}>
                        <button
                          type="button"
                          className={styles.storeActionBtn}
                          onClick={() => handleEditStore(store)}
                          disabled={storeSaving}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={styles.storeDeleteBtn}
                          onClick={() => handleDeleteStore(store)}
                          disabled={storeSaving}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Add / Edit Form Modal Dialog */}
      {showFormModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            {/* Modal Header */}
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {formMode === "add" ? "Add New Jewelry Piece" : "Edit Jewelry Details"}
              </h3>
              <button onClick={() => setShowFormModal(false)} className={styles.modalClose}>
                &times;
              </button>
            </div>
            
            {/* Form */}
            <form onSubmit={handleSaveProduct}>
              <div className={styles.form}>
                <div className={styles.formGrid}>
                  <div className={styles.formField}>
                    <label htmlFor="prod-name" className={styles.formLabel}>Product Name *</label>
                    <input
                      id="prod-name"
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="e.g. Vintage Gold Ring"
                      className={styles.formInput}
                      required
                    />
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="prod-price" className={styles.formLabel}>Base Price (₹) *</label>
                    <input
                      id="prod-price"
                      type="number"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder="999"
                      className={styles.formInput}
                      required
                      min="0"
                      step="any"
                    />
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formField}>
                    <label htmlFor="prod-category" className={styles.formLabel}>Category *</label>
                    <select
                      id="prod-category"
                      value={["neckpieces", "necklaces", "necklace"].includes(formCategory.toLowerCase()) ? "necklaces" : formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className={styles.selectInput}
                      required
                    >
                      <option value="rings">Rings</option>
                      <option value="necklaces">Neckpieces / Necklaces</option>
                      <option value="bracelets">Bracelets</option>
                      <option value="earrings">Earrings</option>
                    </select>
                  </div>
                  <div className={styles.formField} style={{ justifyContent: "center" }}>
                    <div className={styles.stockToggleRow}>
                      <input
                        id="prod-stock"
                        type="checkbox"
                        checked={formInStock}
                        onChange={(e) => setFormInStock(e.target.checked)}
                        className={styles.checkboxInput}
                      />
                      <label htmlFor="prod-stock" className={styles.formLabel} style={{ cursor: "pointer", userSelect: "none" }}>
                        Currently In Stock
                      </label>
                    </div>
                  </div>
                </div>

                <div className={styles.formFieldFull}>
                  <label htmlFor="prod-image" className={styles.formLabel}>Google Drive Image URL *</label>
                  <input
                    id="prod-image"
                    type="url"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className={styles.formInput}
                    required
                  />
                </div>

                {/* Real-time Image Preview Pane */}
                <div className={styles.formFieldFull}>
                  <label className={styles.formLabel}>Real-Time Image Preview</label>
                  <div className={styles.previewBox}>
                    {formPreviewUrl ? (
                      <>
                        <img
                          src={formPreviewUrl}
                          alt="Live Preview"
                          className={styles.previewImage}
                          referrerPolicy="no-referrer"
                          onError={() => {
                            // Handler in case the ID parsed correctly but the link fails CORS/public access
                          }}
                        />
                        <span className={styles.previewStatusSuccess}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                          Drive Image Link Parsed Successfully
                        </span>
                      </>
                    ) : (
                      <>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                          <circle cx="9" cy="9" r="2" />
                          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                        </svg>
                        <span className={styles.previewText}>
                          Paste a publicly accessible Google Drive sharing link to load image.
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className={styles.formFieldFull}>
                  <label htmlFor="prod-desc" className={styles.formLabel}>Product Description</label>
                  <textarea
                    id="prod-desc"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Write details about materials, dimensions, and craft..."
                    className={styles.formTextarea}
                  />
                </div>
              </div>

              {/* Modal controls */}
              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className={styles.cancelBtn}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.saveBtn}
                  disabled={loading || !formName || !formPrice || !formImageUrl}
                >
                  {loading ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && productToDelete && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal} style={{ maxWidth: "440px" }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle} style={{ color: "var(--color-danger)" }}>
                Delete Jewelry Item
              </h3>
              <button onClick={() => setShowDeleteModal(false)} className={styles.modalClose}>
                &times;
              </button>
            </div>
            <div className={styles.confirmContent}>
              <div className={styles.confirmWarningIcon}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <p>
                Are you sure you want to permanently delete **{productToDelete.name}**?
              </p>
              <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                This operation cannot be undone. It will be removed from the database.
              </p>
            </div>
            <div className={styles.modalActions}>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className={styles.cancelBtn}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteProduct}
                className={styles.deleteBtn}
                disabled={loading}
              >
                {loading ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
