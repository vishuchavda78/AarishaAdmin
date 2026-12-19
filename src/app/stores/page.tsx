"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./stores.module.css";

interface StoreLocation {
  id: string;
  landmark: string;
  maps_url: string;
  created_at: string;
}

export default function StoresPage() {
  const router = useRouter();

  const [stores, setStores] = useState<StoreLocation[]>([]);
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<{ message: string; isError?: boolean } | null>(null);

  const [landmark, setLandmark] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const showNotification = (message: string, isError = false) => {
    setNotification({ message, isError });
  };

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const fetchStores = async () => {
    try {
      setFetching(true);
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
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, []);

  const resetForm = () => {
    setLandmark("");
    setMapsUrl("");
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLandmark = landmark.trim();
    const trimmedUrl = mapsUrl.trim();

    if (!trimmedLandmark) {
      showNotification("Please enter a landmark.", true);
      return;
    }
    if (!trimmedUrl) {
      showNotification("Please paste a Google Maps link.", true);
      return;
    }

    setSaving(true);
    try {
      const url = editingId ? `/api/stores/${editingId}` : "/api/stores";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ landmark: trimmedLandmark, maps_url: trimmedUrl }),
      });
      const data = await res.json();

      if (res.ok && data.success && data.store) {
        if (editingId) {
          setStores((prev) => prev.map((s) => (s.id === editingId ? data.store : s)));
          showNotification(`Updated store "${data.store.landmark}".`);
        } else {
          setStores((prev) => [data.store, ...prev]);
          showNotification(`Added store "${data.store.landmark}".`);
        }
        resetForm();
      } else {
        showNotification(data.error || "Failed to save store.", true);
      }
    } catch (err) {
      console.error("Save store error:", err);
      showNotification("Network error while saving store.", true);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (store: StoreLocation) => {
    setEditingId(store.id);
    setLandmark(store.landmark);
    setMapsUrl(store.maps_url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (store: StoreLocation) => {
    if (!confirm(`Remove store "${store.landmark}"?`)) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/stores/${store.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok && data.success) {
        setStores((prev) => prev.filter((s) => s.id !== store.id));
        if (editingId === store.id) resetForm();
        showNotification(`Removed store "${store.landmark}".`);
      } else {
        showNotification(data.error || "Failed to delete store.", true);
      }
    } catch (err) {
      console.error("Delete store error:", err);
      showNotification("Network error while deleting store.", true);
    } finally {
      setSaving(false);
    }
  };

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

  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <h1 className={styles.title}>Aarisha</h1>
          <span className={styles.badge}>Admin Panel</span>
        </div>
        <div className={styles.headerActions}>
          <button type="button" onClick={() => router.push("/?section=discounts")} className={styles.headerLink}>
            Discount products
          </button>
          <button type="button" onClick={() => router.push("/?section=stores")} className={styles.headerLink}>
            Add store
          </button>
          <button type="button" onClick={() => router.push("/?action=add-product")} className={styles.headerLink}>
            Add product
          </button>
          <button type="button" onClick={handleLogout} className={styles.logoutBtn}>
            Log Out
          </button>
        </div>
      </header>

      <main className={styles.content}>
        <div className={styles.pageHeader}>
          <div>
            <h2 className={styles.pageTitle}>Store Locations</h2>
            <span className={styles.pageSubtitle}>
              Manage locations displayed under &ldquo;Find us at&rdquo; on the storefront.
            </span>
          </div>
        </div>

        {notification && (
          <div
            role="alert"
            className={notification.isError ? styles.notificationError : styles.notification}
          >
            <span>{notification.message}</span>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className={styles.notificationClose}
              aria-label="Dismiss notification"
            >
              &times;
            </button>
          </div>
        )}

        <form className={styles.formCard} onSubmit={handleSubmit}>
          <h3 className={styles.formHeading}>{editingId ? "Edit Store" : "Add Store"}</h3>
          <div className={styles.formGrid}>
            <div className={styles.fieldGroup}>
              <label htmlFor="store-landmark" className={styles.label}>
                Landmark
              </label>
              <input
                id="store-landmark"
                type="text"
                className={styles.input}
                placeholder="e.g. Near Law Garden, Ahmedabad"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                maxLength={200}
                disabled={saving}
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="store-maps-url" className={styles.label}>
                Google Maps Link
              </label>
              <input
                id="store-maps-url"
                type="url"
                className={styles.input}
                placeholder="https://maps.app.goo.gl/... or https://www.google.com/maps/..."
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                disabled={saving}
                required
              />
            </div>

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryBtn} disabled={saving}>
                {saving ? "Saving..." : editingId ? "Save Changes" : "Add Store"}
              </button>
              {editingId && (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>

        {fetching ? (
          <div className={styles.loading}>
            <div className={styles.spinner} />
            <p>Loading stores...</p>
          </div>
        ) : stores.length === 0 ? (
          <div className={styles.emptyState}>
            <h3 className={styles.emptyTitle}>No Stores Added Yet</h3>
            <p>Add a landmark and Google Maps link above to show it under &ldquo;Find us at&rdquo;.</p>
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <div className={styles.tableHeader}>
              <span>Landmark</span>
              <span>Google Maps Link</span>
              <span style={{ textAlign: "right" }}>Actions</span>
            </div>
            {stores.map((store) => (
              <div key={store.id} className={styles.tableRow}>
                <span className={styles.landmarkCell}>{store.landmark}</span>
                <a
                  href={store.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.mapsLink}
                >
                  <span>{store.maps_url}</span>
                  <span aria-hidden="true">&#8599;</span>
                </a>
                <div className={styles.rowActions}>
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => handleEdit(store)}
                    disabled={saving}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={() => handleDelete(store)}
                    disabled={saving}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
