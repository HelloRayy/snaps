import { Circle, MapPin, Plus, RefreshCw, Search, SquarePen, Trash2, X } from 'lucide-react';
import React, { useState, useEffect, useMemo } from 'react';
import { adminService, type SchoolMeetingPointRow } from '../services/adminService';
import { AdminModalPortal } from '../components/AdminModalPortal';
import { AdminTooltip } from '../components/AdminTooltip';

export function MeetingPointsTab() {
  const [spots, setSpots] = useState<SchoolMeetingPointRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState<number | 'all'>('all');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSpot, setEditingSpot] = useState<SchoolMeetingPointRow | null>(null);
  const [deleteConfirmSpot, setDeleteConfirmSpot] = useState<SchoolMeetingPointRow | null>(null);

  // Form State
  const [floor, setFloor] = useState<number>(1);
  const [name, setName] = useState('');
  const [areaCategory, setAreaCategory] = useState('Kantin & Sosialisasi');
  const [description, setDescription] = useState('');
  const [coordX, setCoordX] = useState<number>(50);
  const [coordY, setCoordY] = useState<number>(50);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSpots = async () => {
    setIsLoading(true);
    try {
      const data = await adminService.getMeetingPoints();
      setSpots(data);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal memuat titik temu: ${e?.message || e}` });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSpots();
  }, []);

  const openAddModal = () => {
    setEditingSpot(null);
    setFloor(1);
    setName('');
    setAreaCategory('Kantin & Sosialisasi');
    setDescription('');
    setCoordX(50);
    setCoordY(50);
    setIsModalOpen(true);
  };

  const openEditModal = (spot: SchoolMeetingPointRow) => {
    setEditingSpot(spot);
    setFloor(spot.floor);
    setName(spot.name);
    setAreaCategory(spot.area_category);
    setDescription(spot.description || '');
    setCoordX(spot.coordinates_x || 50);
    setCoordY(spot.coordinates_y || 50);
    setIsModalOpen(true);
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      await adminService.updateMeetingPoint(id, { is_active: !currentStatus });
      setSpots((prev) =>
        prev.map((s) => (s.id === id ? { ...s, is_active: !currentStatus } : s))
      );
      setFeedbackMsg({
        type: 'success',
        text: `Titik temu ${!currentStatus ? 'diaktifkan' : 'dinonaktifkan'}.`,
      });
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal mengubah status: ${e?.message || e}` });
    }
  };

  const handleDeleteSpot = async () => {
    if (!deleteConfirmSpot) return;
    const spotName = deleteConfirmSpot.name;
    try {
      await adminService.deleteMeetingPoint(deleteConfirmSpot.id);
      setSpots((prev) => prev.filter((s) => s.id !== deleteConfirmSpot.id));
      setFeedbackMsg({ type: 'success', text: `Spot "${spotName}" berhasil dihapus.` });
      setDeleteConfirmSpot(null);
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal menghapus: ${e?.message || e}` });
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      if (editingSpot) {
        const updated = await adminService.updateMeetingPoint(editingSpot.id, {
          name: name.trim(),
          floor,
          area_category: areaCategory,
          description: description.trim(),
          coordinates_x: coordX,
          coordinates_y: coordY,
        });
        setSpots((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        setFeedbackMsg({ type: 'success', text: `Spot "${updated.name}" berhasil diperbarui.` });
      } else {
        const created = await adminService.createMeetingPoint({
          name: name.trim(),
          floor,
          area_category: areaCategory,
          description: description.trim(),
          coordinates_x: coordX,
          coordinates_y: coordY,
          is_active: true,
        });
        setSpots((prev) => [created, ...prev]);
        setFeedbackMsg({ type: 'success', text: `Spot "${created.name}" berhasil ditambahkan.` });
      }
      setIsModalOpen(false);
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal menyimpan spot: ${err?.message || err}` });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredSpots = useMemo(() => {
    return spots.filter((spot) => {
      const matchSearch =
        spot.name.toLowerCase().includes(search.toLowerCase()) ||
        spot.area_category.toLowerCase().includes(search.toLowerCase()) ||
        (spot.description && spot.description.toLowerCase().includes(search.toLowerCase()));
      const matchFloor = floorFilter === 'all' || spot.floor === floorFilter;
      return matchSearch && matchFloor;
    });
  }, [spots, search, floorFilter]);

  return (
    <>
      {/* 1. Page Header (CoolAdmin Source of Truth) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 [&_h1]:text-[22px] [&_h1]:font-medium [&_h1]:tracking-[-0.02em] [&_h1]:text-fg [&_.subtitle]:text-[13px] [&_.subtitle]:text-fg-muted [&_.subtitle]:mt-0.5">
        <div>
          <h1>Titik Temu COD Kampus</h1>
          <p className="subtitle">
            Daftar spot resmi yang diakui sekolah untuk serah terima transaksi COD siswa SMKN 8 Semarang.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
            onClick={fetchSpots}
            disabled={isLoading}
            aria-label="Refresh spot COD"
          >
            <RefreshCw className={`w-3.5 h-3.5 inline-block shrink-0 ${isLoading ? "animate-spin" : ""}`} />
            Segarkan
          </button>
          <button type="button" className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] hover:opacity-90" onClick={openAddModal}>
            <Plus className="w-3.5 h-3.5 inline-block shrink-0" />
            Tambah Spot COD
          </button>
        </div>
      </div>

      {/* Feedback banner if any */}
      {feedbackMsg && (
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '6px',
            background: feedbackMsg.type === 'success' ? '#e0f3f1' : '#fce7f3',
            color: feedbackMsg.type === 'success' ? '#11998e' : '#ec4899',
            fontSize: '13px',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Circle className="w-3.5 h-3.5 inline-block shrink-0" />
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* 2. Main Meeting Points Table Card */}
      <section className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg">
        {/* Filter Bar Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-border-soft flex flex-wrap items-center justify-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', width: '260px' }}>
              <input
                type="text"
                className="au-input"
                placeholder="Cari nama spot, kategori..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  height: '36px',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  padding: '0 12px 0 34px',
                  fontSize: '13px',
                }}
              />
              <Search className="w-3.5 h-3.5 inline-block shrink-0" style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--fg-subtle)',
                  fontSize: '12px',
                }} />
            </div>

            {/* Filter Floor */}
            <select
              value={floorFilter}
              onChange={(e) =>
                setFloorFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              style={{
                height: '36px',
                borderRadius: '6px',
                border: '1px solid var(--border)',
                padding: '0 10px',
                fontSize: '13px',
                color: 'var(--fg-muted)',
                background: 'var(--surface)',
              }}
            >
              <option value="all">Semua Lantai Gedung</option>
              <option value="1">Lantai 1</option>
              <option value="2">Lantai 2</option>
              <option value="3">Lantai 3</option>
            </select>
          </div>

          <div style={{ fontSize: '12.5px', color: 'var(--fg-muted)' }}>
            Total: <b>{filteredSpots.length}</b> spot terdaftar
          </div>
        </header>

        {/* Data Table (CoolAdmin w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft) */}
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft">
            <thead>
              <tr>
                <th>Nama Titik Temu</th>
                <th>Kategori Area</th>
                <th>Lantai Gedung</th>
                <th>Status Spot</th>
                <th className="num">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '32px 0', color: 'var(--fg-subtle)' }}>
                    <RefreshCw className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" style={{ marginRight: '8px' }} />
                    Memuat daftar spot COD...
                  </td>
                </tr>
              ) : filteredSpots.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '32px 0', color: 'var(--fg-subtle)' }}>
                    Belum ada titik temu COD yang terdaftar.
                  </td>
                </tr>
              ) : (
                filteredSpots.map((spot) => (
                  <tr key={spot.id}>
                    <td>
                      <div className="row-product">
                        <div
                          className="row-product__icon"
                          style={{
                            background: spot.is_active ? '#e0f3f1' : 'var(--raised)',
                            color: spot.is_active ? '#11998e' : 'var(--fg-subtle)',
                          }}
                        >
                          <MapPin className="w-3.5 h-3.5 inline-block shrink-0" />
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--fg)' }}>{spot.name}</div>
                          <div style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                            {spot.description || 'Zona serah terima COD'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 600,
                          background: 'var(--select-soft)',
                          color: 'var(--select-text)',
                        }}
                      >
                        {spot.area_category}
                      </span>
                    </td>
                    <td style={{ fontSize: '13px', color: 'var(--fg-muted)', fontWeight: 500 }}>
                      Lantai {spot.floor}
                    </td>
                    <td>
                      <AdminTooltip
                        content={spot.is_active ? 'Nonaktifkan titik COD' : 'Aktifkan titik COD'}
                        placement="top"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleActive(spot.id, spot.is_active)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            border: '1px solid',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            background: spot.is_active ? '#e0f3f1' : 'var(--subtle)',
                            borderColor: spot.is_active ? 'var(--success-soft)' : 'var(--border)',
                            color: spot.is_active ? '#10b981' : 'var(--fg-subtle)',
                          }}
                        >
                          <Circle className="w-3.5 h-3.5 inline-block shrink-0" />
                          {spot.is_active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </AdminTooltip>
                    </td>
                    <td className="num">
                      <div className="table-data-feature">
                        {/* Edit Button */}
                        <AdminTooltip content="Edit titik kumpul" placement="top">
                          <button
                            type="button"
                            className="item"
                            onClick={() => openEditModal(spot)}
                            style={{ border: 0, cursor: 'pointer' }}
                          >
                            <SquarePen className="w-3.5 h-3.5 inline-block shrink-0" />
                          </button>
                        </AdminTooltip>

                        {/* Delete Button */}
                        <AdminTooltip content="Hapus titik kumpul" placement="top" variant="danger">
                          <button
                            type="button"
                            className="item"
                            onClick={() => setDeleteConfirmSpot(spot)}
                            style={{ border: 0, cursor: 'pointer', color: 'var(--danger-text)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
                          </button>
                        </AdminTooltip>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Spot Modal */}
      <AdminModalPortal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <div
          style={{
            background: 'var(--surface)',
            borderRadius: '8px',
            padding: '24px',
            maxWidth: '620px',
            width: '100%',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          }}
        >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
                paddingBottom: '12px',
                borderBottom: '1px solid var(--raised)',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--fg)' }}>
                {editingSpot ? 'Edit Titik Temu COD' : 'Tambah Titik Temu COD'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'transparent', border: 0, color: 'var(--fg-subtle)', cursor: 'pointer' }}
              >
                <X className="w-3.5 h-3.5 inline-block shrink-0" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: 'var(--fg-muted)', marginBottom: '6px' }}>
                  Nama Titik Temu
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Gazebo Depan Bengkel PPLG"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{
                    width: '100%',
                    height: '38px',
                    borderRadius: '6px',
                    border: '1px solid var(--border)',
                    padding: '0 12px',
                    fontSize: '13px',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: 'var(--fg-muted)', marginBottom: '6px' }}>
                    Lantai Gedung
                  </label>
                  <select
                    value={floor}
                    onChange={(e) => setFloor(Number(e.target.value))}
                    style={{
                      width: '100%',
                      height: '38px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      padding: '0 10px',
                      fontSize: '13px',
                      background: 'var(--surface)',
                    }}
                  >
                    <option value={1}>Lantai 1</option>
                    <option value={2}>Lantai 2</option>
                    <option value={3}>Lantai 3</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: 'var(--fg-muted)', marginBottom: '6px' }}>
                    Kategori Area
                  </label>
                  <select
                    value={areaCategory}
                    onChange={(e) => setAreaCategory(e.target.value)}
                    style={{
                      width: '100%',
                      height: '38px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      padding: '0 10px',
                      fontSize: '13px',
                      background: 'var(--surface)',
                    }}
                  >
                    <option value="Kantin & Sosialisasi">Kantin & Sosialisasi</option>
                    <option value="Bengkel / Lab">Bengkel / Lab</option>
                    <option value="Lapangan & Selasar">Lapangan & Selasar</option>
                    <option value="Lobby Utama">Lobby Utama</option>
                    <option value="Perpustakaan">Perpustakaan</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: 'var(--fg-muted)', marginBottom: '6px' }}>
                  Deskripsi / Petunjuk Arah
                </label>
                <textarea
                  rows={3}
                  placeholder="Petunjuk detail agar siswa mudah menemukan spot..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  style={{
                    width: '100%',
                    borderRadius: '6px',
                    border: '1px solid var(--border)',
                    padding: '8px 12px',
                    fontSize: '13px',
                    resize: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                  onClick={() => setIsModalOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] hover:opacity-90"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Menyimpan...' : editingSpot ? 'Simpan Perubahan' : 'Tambah Spot'}
                </button>
              </div>
            </form>
          </div>
        </AdminModalPortal>

      {/* Confirmation Modal for Delete Spot */}
      <AdminModalPortal
        isOpen={!!deleteConfirmSpot}
        onClose={() => setDeleteConfirmSpot(null)}
      >
        {deleteConfirmSpot && (
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: '8px',
              padding: '24px',
              maxWidth: '480px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: 'var(--danger-soft)',
                  color: 'var(--danger-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                }}
              >
                <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--fg)' }}>
                  Hapus Titik Temu COD
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                  Spot tidak akan muncul lagi di pemilih COD.
                </span>
              </div>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--fg-muted)', lineHeight: 1.5, margin: '0 0 20px' }}>
              Apakah Anda yakin ingin menghapus spot <b>"{deleteConfirmSpot.name}"</b>?
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                onClick={() => setDeleteConfirmSpot(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] hover:opacity-90"
                style={{ background: 'var(--danger-text)', borderColor: 'var(--danger-text)' }}
                onClick={handleDeleteSpot}
              >
                Hapus Spot
              </button>
            </div>
          </div>
        )}
      </AdminModalPortal>
    </>
  );
}
