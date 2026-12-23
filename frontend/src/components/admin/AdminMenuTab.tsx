'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, FolderPlus } from 'lucide-react';
import type { AddOnDTO, CategoryDTO, FoodItemDTO } from '@atithi/shared';
import { apiRequest, resolveImageUrl } from '@/lib/api';
import { formatInr } from '@/lib/format';

export function AdminMenuTab() {
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [dishes, setDishes] = useState<FoodItemDTO[]>([]);
  const [addOns, setAddOns] = useState<AddOnDTO[]>([]);

  const [catName, setCatName] = useState('');
  const [addOnForm, setAddOnForm] = useState({ name: '', priceInr: 40 });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [dishForm, setDishForm] = useState({
    name: '',
    description: '',
    categoryId: '',
    priceInr: 220,
    imageUrl: '/images/north-indian-thali.jpg',
    isVeg: true,
    isAvailable: true,
    preparationTimeMins: 15,
    isPopular: false,
    isRecommended: false,
    addOns: [] as string[],
  });

  const loadAll = useCallback(() => {
    Promise.all([
      apiRequest<CategoryDTO[]>('/categories?includeInactive=true'),
      apiRequest<{ items: FoodItemDTO[] }>('/menu?limit=200'),
      apiRequest<AddOnDTO[]>('/menu/addons'),
    ])
      .then(([cats, menuRes, aos]) => {
        setCategories(cats);
        setDishes(menuRes.items);
        setAddOns(aos);
        if (cats.length > 0 && !dishForm.categoryId) {
          setDishForm((prev) => ({ ...prev, categoryId: cats[0]._id }));
        }
      })
      .catch(() => null);
  }, [dishForm.categoryId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ url: string }>('/menu/upload-image', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setDishForm((prev) => ({ ...prev, imageUrl: res.url }));
      setMsg('Image uploaded successfully');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveDish(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const payload = {
      ...dishForm,
      priceInr: Number(dishForm.priceInr),
      preparationTimeMins: Number(dishForm.preparationTimeMins),
    };
    if (editingId) {
      await apiRequest(`/menu/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setMsg('Dish updated');
    } else {
      await apiRequest('/menu', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMsg('Dish added to live menu');
    }
    setEditingId(null);
    setDishForm({
      name: '',
      description: '',
      categoryId: categories[0]?._id || '',
      priceInr: 220,
      imageUrl: '/images/north-indian-thali.jpg',
      isVeg: true,
      isAvailable: true,
      preparationTimeMins: 15,
      isPopular: false,
      isRecommended: false,
      addOns: [],
    });
    loadAll();
  }

  async function toggleDishAvailability(dish: FoodItemDTO) {
    await apiRequest(`/menu/${dish._id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable: !dish.isAvailable }),
    });
    loadAll();
  }

  async function deleteDish(id: string) {
    await apiRequest(`/menu/${id}`, { method: 'DELETE' });
    loadAll();
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    await apiRequest('/categories', {
      method: 'POST',
      body: JSON.stringify({ name: catName.trim(), displayOrder: categories.length + 1 }),
    });
    setCatName('');
    loadAll();
  }

  async function handleCreateAddOn(e: React.FormEvent) {
    e.preventDefault();
    if (!addOnForm.name.trim()) return;
    await apiRequest('/menu/addons', {
      method: 'POST',
      body: JSON.stringify({ name: addOnForm.name.trim(), priceInr: Number(addOnForm.priceInr) }),
    });
    setAddOnForm({ name: '', priceInr: 40 });
    loadAll();
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Dish Form */}
        <form
          onSubmit={handleSaveDish}
          className="lg:col-span-5 rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs space-y-3"
        >
          <h3 className="font-display text-2xl font-bold text-burgundy-950">
            {editingId ? 'Edit Dish' : 'Add New Food Item'}
          </h3>

          <input
            required
            type="text"
            placeholder="Dish Name"
            value={dishForm.name}
            onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
            className="w-full rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
          />

          <textarea
            required
            rows={2}
            placeholder="Dish description"
            value={dishForm.description}
            onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })}
            className="w-full rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <select
              required
              value={dishForm.categoryId}
              onChange={(e) => setDishForm({ ...dishForm, categoryId: e.target.value })}
              className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              type="number"
              min={0}
              placeholder="Price (INR)"
              value={dishForm.priceInr}
              onChange={(e) => setDishForm({ ...dishForm, priceInr: Number(e.target.value) })}
              className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              min={1}
              placeholder="Prep mins"
              value={dishForm.preparationTimeMins}
              onChange={(e) =>
                setDishForm({ ...dishForm, preparationTimeMins: Number(e.target.value) })
              }
              className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
            />
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-burgundy-800/20 bg-cream-50 px-3 py-2 text-xs font-semibold text-burgundy-900">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>

          <input
            type="text"
            placeholder="Image URL"
            value={dishForm.imageUrl}
            onChange={(e) => setDishForm({ ...dishForm, imageUrl: e.target.value })}
            className="w-full rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
          />

          <div className="flex flex-wrap gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={dishForm.isVeg}
                onChange={(e) => setDishForm({ ...dishForm, isVeg: e.target.checked })}
              />
              Veg
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={dishForm.isPopular}
                onChange={(e) => setDishForm({ ...dishForm, isPopular: e.target.checked })}
              />
              Popular
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={dishForm.isRecommended}
                onChange={(e) => setDishForm({ ...dishForm, isRecommended: e.target.checked })}
              />
              Recommended
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={dishForm.isAvailable}
                onChange={(e) => setDishForm({ ...dishForm, isAvailable: e.target.checked })}
              />
              Available
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-burgundy-800 py-2.5 text-xs font-bold text-cream-50 hover:bg-burgundy-900"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingId ? 'Save Dish Changes' : 'Create Dish'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="rounded-full border px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Categories & Add-ons Quick Managers */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs space-y-3">
            <h3 className="font-display text-xl font-bold text-burgundy-950">
              Categories ({categories.length})
            </h3>
            <form onSubmit={handleCreateCategory} className="flex gap-2">
              <input
                type="text"
                placeholder="New category name..."
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="flex-1 rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-burgundy-800 px-3.5 py-2 text-xs font-bold text-cream-50"
              >
                <FolderPlus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => (
                <span
                  key={c._id}
                  className="rounded-full border border-burgundy-800/15 bg-cream-50 px-3 py-1 text-xs font-medium text-burgundy-900"
                >
                  {c.name}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs space-y-3">
            <h3 className="font-display text-xl font-bold text-burgundy-950">
              Optional Add-ons ({addOns.length})
            </h3>
            <form onSubmit={handleCreateAddOn} className="flex gap-2">
              <input
                type="text"
                placeholder="Add-on name"
                value={addOnForm.name}
                onChange={(e) => setAddOnForm({ ...addOnForm, name: e.target.value })}
                className="flex-1 rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
              />
              <input
                type="number"
                placeholder="₹"
                value={addOnForm.priceInr}
                onChange={(e) => setAddOnForm({ ...addOnForm, priceInr: Number(e.target.value) })}
                className="w-24 rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-burgundy-800 px-3.5 py-2 text-xs font-bold text-cream-50"
              >
                Add
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {addOns.map((a) => (
                <span
                  key={a._id}
                  className="rounded-full border border-burgundy-800/15 bg-cream-50 px-3 py-1 text-xs"
                >
                  {a.name} · {formatInr(a.priceInr)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Menu Table */}
      <div className="overflow-x-auto rounded-2xl border border-burgundy-800/10 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-cream-100 text-[11px] font-bold uppercase text-burgundy-900">
            <tr>
              <th className="px-4 py-3">Dish</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-burgundy-800/10">
            {dishes.map((d) => {
              const catObj = typeof d.categoryId === 'object' ? d.categoryId : null;
              return (
                <tr key={d._id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveImageUrl(d.imageUrl)}
                        alt={d.name}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                      <div>
                        <div className="font-bold text-ink-900">{d.name}</div>
                        <div className="text-[11px] text-ink-500">
                          {d.isVeg ? 'Veg' : 'Non-Veg'} {d.isPopular ? '· Popular' : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{catObj?.name || 'Menu'}</td>
                  <td className="px-4 py-3 font-bold text-burgundy-900">
                    {formatInr(d.priceInr)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleDishAvailability(d)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        d.isAvailable
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {d.isAvailable ? 'Available' : 'Unavailable'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(d._id);
                        setDishForm({
                          name: d.name,
                          description: d.description,
                          categoryId: catObj?._id || String(d.categoryId),
                          priceInr: d.priceInr,
                          imageUrl: d.imageUrl,
                          isVeg: d.isVeg,
                          isAvailable: d.isAvailable,
                          preparationTimeMins: d.preparationTimeMins,
                          isPopular: d.isPopular,
                          isRecommended: d.isRecommended,
                          addOns: (d.addOns || []).map((a) => a._id),
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-burgundy-900"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDish(d._id)}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-2.5 py-1 text-rose-700"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
