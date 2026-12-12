import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Target,
  Plus,
  Search,
  RefreshCw,
  Edit3,
  Trash2,
  X,
  Clock,
  Flag,
  User,
  Calendar,
  LayoutGrid,
  List,
  CheckSquare,
  Square,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { BrandLoader } from './BrandLoader';
import { ConfirmModal, FeedbackPopup } from './ConfirmModal';
import { AdminIcon3D } from './AdminIcon3D';

export interface PlanningMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface PlanningGoal {
  id: string;
  title: string;
  description?: string;
  category: 'comercial' | 'financeiro' | 'operacoes' | 'marketing' | 'produto' | 'equipa';
  period: string;
  owner: string;
  status: 'planeado' | 'em_progresso' | 'em_risco' | 'concluido' | 'pausado';
  priority: 'baixa' | 'media' | 'alta' | 'critica';
  targetValue: number;
  currentValue: number;
  unit: string;
  dueDate?: string | null;
  milestones: PlanningMilestone[];
  createdAt?: string;
  updatedAt?: string;
}

const CATEGORY_META: Record<
  PlanningGoal['category'],
  { label: string; badge: string; bar: string }
> = {
  comercial: {
    label: 'Comercial & Vendas',
    badge: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    bar: 'bg-sky-500',
  },
  financeiro: {
    label: 'Financeiro',
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    bar: 'bg-emerald-500',
  },
  operacoes: {
    label: 'Operações & SLA',
    badge: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    bar: 'bg-indigo-500',
  },
  marketing: {
    label: 'Marketing & Marca',
    badge: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    bar: 'bg-violet-500',
  },
  produto: {
    label: 'Produto & Tecnologia',
    badge: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    bar: 'bg-cyan-500',
  },
  equipa: {
    label: 'Equipa & Cultura',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    bar: 'bg-amber-500',
  },
};

const STATUS_META: Record<
  PlanningGoal['status'],
  { label: string; badge: string }
> = {
  planeado: { label: 'Planeado', badge: 'bg-slate-500/15 text-slate-400 border-slate-500/30' },
  em_progresso: { label: 'Em Progresso', badge: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  em_risco: { label: 'Em Risco', badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
  concluido: { label: 'Concluído', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  pausado: { label: 'Pausado', badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
};

const PRIORITY_META: Record<
  PlanningGoal['priority'],
  { label: string; color: string }
> = {
  baixa: { label: 'Baixa', color: 'text-slate-400' },
  media: { label: 'Média', color: 'text-sky-400' },
  alta: { label: 'Alta', color: 'text-amber-400' },
  critica: { label: 'Crítica', color: 'text-rose-400' },
};

const PERIOD_OPTIONS = [
  '2026-Q1',
  '2026-Q2',
  '2026-Q3',
  '2026-Q4',
  '2026-Anual',
  '2027-Q1',
  '2027-Anual',
  'Mensal',
];

function computeProgress(goal: PlanningGoal): number {
  if (goal.status === 'concluido') return 100;
  if (goal.targetValue > 0) {
    return Math.max(0, Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)));
  }
  if (goal.milestones && goal.milestones.length > 0) {
    const done = goal.milestones.filter((m) => m.done).length;
    return Math.round((done / goal.milestones.length) * 100);
  }
  return 0;
}

export function PlanningManager() {
  const [goals, setGoals] = useState<PlanningGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [search, setSearch] = useState('');
  const [filterPeriod, setFilterPeriod] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PlanningGoal | null>(null);
  const [saving, setSaving] = useState(false);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<PlanningGoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [feedback, setFeedback] = useState<{
    open: boolean;
    type: 'success' | 'error';
    title: string;
    message: string;
  }>({ open: false, type: 'success', title: '', message: '' });

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'comercial' as PlanningGoal['category'],
    period: '2026-Q4',
    owner: 'Equipa JOGIMIL',
    status: 'em_progresso' as PlanningGoal['status'],
    priority: 'alta' as PlanningGoal['priority'],
    targetValue: 100,
    currentValue: 0,
    unit: '%',
    dueDate: '',
    milestones: [] as PlanningMilestone[],
  });

  const loadGoals = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ success: boolean; goals?: PlanningGoal[] }>('/api/v1/admin/planning/goals');
      if (res.success && Array.isArray(res.goals)) {
        setGoals(res.goals);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const availablePeriods = useMemo(() => {
    const set = new Set<string>(PERIOD_OPTIONS);
    for (const g of goals) {
      if (g.period) set.add(g.period);
    }
    return Array.from(set);
  }, [goals]);

  const filteredGoals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return goals.filter((g) => {
      if (filterPeriod !== 'all' && g.period !== filterPeriod) return false;
      if (filterCategory !== 'all' && g.category !== filterCategory) return false;
      if (filterStatus !== 'all' && g.status !== filterStatus) return false;
      if (
        q &&
        !g.title.toLowerCase().includes(q) &&
        !(g.description || '').toLowerCase().includes(q) &&
        !(g.owner || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [goals, search, filterPeriod, filterCategory, filterStatus]);

  const metrics = useMemo(() => {
    const total = goals.length;
    const completed = goals.filter((g) => g.status === 'concluido').length;
    const atRisk = goals.filter((g) => {
      if (g.status === 'em_risco') return true;
      if (g.status !== 'concluido' && g.dueDate && new Date(g.dueDate).getTime() < Date.now()) {
        return true;
      }
      return false;
    }).length;
    const avgProgress =
      total > 0
        ? Math.round(goals.reduce((acc, g) => acc + computeProgress(g), 0) / total)
        : 0;
    return { total, completed, atRisk, avgProgress };
  }, [goals]);

  const openNewModal = () => {
    setEditing(null);
    setNewMilestoneTitle('');
    setForm({
      title: '',
      description: '',
      category: 'comercial',
      period: filterPeriod !== 'all' ? filterPeriod : '2026-Q4',
      owner: 'Equipa JOGIMIL',
      status: 'em_progresso',
      priority: 'alta',
      targetValue: 100,
      currentValue: 0,
      unit: '%',
      dueDate: '',
      milestones: [],
    });
    setModalOpen(true);
  };

  const openEditModal = (goal: PlanningGoal) => {
    setEditing(goal);
    setNewMilestoneTitle('');
    setForm({
      title: goal.title,
      description: goal.description || '',
      category: goal.category || 'comercial',
      period: goal.period || '2026-Q4',
      owner: goal.owner || 'Equipa JOGIMIL',
      status: goal.status || 'em_progresso',
      priority: goal.priority || 'media',
      targetValue: Number(goal.targetValue ?? 100),
      currentValue: Number(goal.currentValue ?? 0),
      unit: goal.unit || '%',
      dueDate: goal.dueDate ? String(goal.dueDate).slice(0, 10) : '',
      milestones: Array.isArray(goal.milestones) ? goal.milestones : [],
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        targetValue: Number(form.targetValue) || 100,
        currentValue: Number(form.currentValue) || 0,
        dueDate: form.dueDate || null,
      };
      if (editing) {
        await apiFetch(`/api/v1/admin/planning/goals/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/v1/admin/planning/goals', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await loadGoals();
      setFeedback({
        open: true,
        type: 'success',
        title: editing ? 'Meta atualizada' : 'Meta criada',
        message: `"${payload.title}" guardada no planeamento estratégico.`,
      });
    } catch (err) {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Erro ao guardar meta',
        message: err instanceof Error ? err.message : 'Falha ao guardar meta.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMilestone = async (goal: PlanningGoal, milestoneId: string) => {
    const updatedMilestones = (goal.milestones || []).map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m
    );
    const doneCount = updatedMilestones.filter((m) => m.done).length;
    const patch: Partial<PlanningGoal> = { milestones: updatedMilestones };
    if (goal.unit === '%' && updatedMilestones.length > 0) {
      const pct = Math.round((doneCount / updatedMilestones.length) * 100);
      patch.currentValue = pct;
      if (pct === 100) patch.status = 'concluido';
      else if (goal.status === 'concluido') patch.status = 'em_progresso';
    }
    try {
      await apiFetch(`/api/v1/admin/planning/goals/${goal.id}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      await loadGoals();
    } catch {
      // ignore
    }
  };

  const handleQuickProgress = async (goal: PlanningGoal, delta: number) => {
    const nextVal = Math.max(0, Math.min(goal.targetValue, Number(goal.currentValue || 0) + delta));
    const nextStatus =
      nextVal >= goal.targetValue
        ? 'concluido'
        : goal.status === 'concluido'
        ? 'em_progresso'
        : goal.status;
    try {
      await apiFetch(`/api/v1/admin/planning/goals/${goal.id}`, {
        method: 'PUT',
        body: JSON.stringify({ currentValue: nextVal, status: nextStatus }),
      });
      await loadGoals();
    } catch {
      // ignore
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/v1/admin/planning/goals/${confirmDelete.id}`, {
        method: 'DELETE',
      });
      setConfirmDelete(null);
      await loadGoals();
      setFeedback({
        open: true,
        type: 'success',
        title: 'Meta removida',
        message: 'A meta foi eliminada do planeamento.',
      });
    } catch (err) {
      setFeedback({
        open: true,
        type: 'error',
        title: 'Erro ao eliminar',
        message: err instanceof Error ? err.message : 'Falha ao eliminar meta.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const addFormMilestone = () => {
    const title = newMilestoneTitle.trim();
    if (!title) return;
    setForm((f) => ({
      ...f,
      milestones: [
        ...f.milestones,
        { id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, title, done: false },
      ],
    }));
    setNewMilestoneTitle('');
  };

  if (loading && goals.length === 0) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3">
        <BrandLoader />
        <p className="text-xs ds-muted">A carregar Planeamento & Metas...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Cabeçalho Executivo */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AdminIcon3D name="target" size={44} />
          <div>
            <h2 className="text-xl font-bold tracking-tight">Planeamento & Metas Estratégicas</h2>
            <p className="text-xs ds-muted mt-0.5">
              Definição de objetivos (OKRs), acompanhamento de KPIs, marcos de execução e prazos da JOGIMIL.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadGoals}
            className="btn btn-secondary text-xs h-9 px-3 gap-1.5"
            title="Atualizar metas"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            onClick={openNewModal}
            className="btn btn-primary text-xs h-9 px-4 gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nova Meta</span>
          </button>
        </div>
      </div>

      {/* 4 Cards KPI Executivos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="ds-card p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider ds-muted">
              Total de Metas
            </p>
            <p className="text-2xl font-bold mt-1">{metrics.total}</p>
            <p className="text-[11px] ds-subtle mt-0.5">Objetivos registados</p>
          </div>
          <AdminIcon3D name="target" size={42} />
        </div>

        <div className="ds-card p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider ds-muted">
              Progresso Global
            </p>
            <p className="text-2xl font-bold mt-1">{metrics.avgProgress}%</p>
            <div className="w-28 h-1.5 bg-slate-500/20 rounded-full mt-1.5 overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full transition-all"
                style={{ width: `${metrics.avgProgress}%` }}
              />
            </div>
          </div>
          <AdminIcon3D name="visits" size={42} />
        </div>

        <div className="ds-card p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider ds-muted">
              Concluídas
            </p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">{metrics.completed}</p>
            <p className="text-[11px] ds-subtle mt-0.5">Metas 100% atingidas</p>
          </div>
          <AdminIcon3D name="check" size={42} />
        </div>

        <div className="ds-card p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider ds-muted">
              Em Risco / Atraso
            </p>
            <p className="text-2xl font-bold text-rose-400 mt-1">{metrics.atRisk}</p>
            <p className="text-[11px] ds-subtle mt-0.5">Requerem atenção</p>
          </div>
          <AdminIcon3D name="clock" size={42} />
        </div>
      </div>

      {/* Barra de Filtros & Vista */}
      <div className="ds-card p-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="h-3.5 w-3.5 ds-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar meta, responsável..."
              className="input h-8 pl-8 text-xs w-full"
            />
          </div>

          <select
            value={filterPeriod}
            onChange={(e) => setFilterPeriod(e.target.value)}
            className="input h-8 text-xs py-0 px-2.5 w-auto"
          >
            <option value="all">Todos os períodos</option>
            {availablePeriods.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="input h-8 text-xs py-0 px-2.5 w-auto"
          >
            <option value="all">Todas as áreas</option>
            {Object.entries(CATEGORY_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="input h-8 text-xs py-0 px-2.5 w-auto"
          >
            <option value="all">Todos os estados</option>
            {Object.entries(STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 self-end xl:self-auto">
          <span className="text-xs ds-muted">{filteredGoals.length} metas</span>
          <div className="flex border ds-divider">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-2.5 py-1 text-xs inline-flex items-center gap-1 ${
                viewMode === 'grid' ? 'bg-sky-600 text-white' : 'ds-muted'
              }`}
              title="Vista em cartões"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1 text-xs inline-flex items-center gap-1 ${
                viewMode === 'list' ? 'bg-sky-600 text-white' : 'ds-muted'
              }`}
              title="Vista em lista"
            >
              <List className="h-3.5 w-3.5" />
              <span>Tabela</span>
            </button>
          </div>
        </div>
      </div>

      {/* Conteúdo Principal */}
      {filteredGoals.length === 0 ? (
        <div className="ds-card p-12 text-center space-y-3">
          <Target className="h-10 w-10 mx-auto ds-subtle" />
          <div>
            <p className="text-sm font-semibold">Nenhuma meta encontrada</p>
            <p className="text-xs ds-muted mt-1">
              Crie objetivos estratégicos trimestrais ou anuais para acompanhar o crescimento da JOGIMIL.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewModal}
            className="btn btn-primary text-xs h-9 px-4 gap-1.5 mx-auto"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Criar Primeira Meta</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredGoals.map((goal) => {
            const cat = CATEGORY_META[goal.category] || CATEGORY_META.comercial;
            const st = STATUS_META[goal.status] || STATUS_META.planeado;
            const prio = PRIORITY_META[goal.priority] || PRIORITY_META.media;
            const pct = computeProgress(goal);
            const step = goal.targetValue >= 100 ? 10 : 1;

            return (
              <div key={goal.id} className="ds-card p-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  {/* Topo: Badges + Ações */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 border ${cat.badge}`}>
                        {cat.label}
                      </span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 border ${st.badge}`}>
                        {st.label}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 border ds-divider ds-muted">
                        {goal.period}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(goal)}
                        title="Editar meta"
                        className="btn btn-ghost btn-icon h-7 w-7"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(goal)}
                        title="Eliminar meta"
                        className="btn btn-ghost btn-icon h-7 w-7 text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Título e Descrição */}
                  <div>
                    <h3 className="text-sm font-semibold leading-snug">{goal.title}</h3>
                    {goal.description && (
                      <p className="text-xs ds-muted mt-1 line-clamp-2">{goal.description}</p>
                    )}
                  </div>

                  {/* Barra de Progresso & Métrica */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold">
                        {goal.currentValue} / {goal.targetValue} {goal.unit}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickProgress(goal, -step)}
                          className="h-5 w-5 border ds-divider text-[11px] hover:bg-slate-500/10"
                          title={`Diminuir ${step}`}
                        >
                          -
                        </button>
                        <span className="font-mono font-bold text-sky-400 min-w-[36px] text-center">
                          {pct}%
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickProgress(goal, step)}
                          className="h-5 w-5 border ds-divider text-[11px] hover:bg-slate-500/10"
                          title={`Aumentar ${step}`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="h-2 w-full bg-slate-500/15 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          goal.status === 'em_risco'
                            ? 'bg-rose-500'
                            : pct >= 100
                            ? 'bg-emerald-500'
                            : cat.bar
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Marcos / Key Results */}
                  {goal.milestones && goal.milestones.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t ds-divider">
                      <p className="text-[10px] font-semibold uppercase tracking-wider ds-muted">
                        Marcos ({goal.milestones.filter((m) => m.done).length}/{goal.milestones.length})
                      </p>
                      <div className="space-y-1 max-h-28 overflow-y-auto">
                        {goal.milestones.map((ms) => (
                          <button
                            key={ms.id}
                            type="button"
                            onClick={() => handleToggleMilestone(goal, ms.id)}
                            className="w-full flex items-center gap-2 text-left text-xs py-0.5 hover:opacity-80"
                          >
                            {ms.done ? (
                              <CheckSquare className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Square className="h-3.5 w-3.5 ds-muted shrink-0" />
                            )}
                            <span className={`truncate ${ms.done ? 'line-through ds-muted' : ''}`}>
                              {ms.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Rodapé: Responsável, Prioridade, Prazo */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t ds-divider text-[11px] ds-muted">
                  <span className="inline-flex items-center gap-1 truncate">
                    <User className="h-3 w-3" /> {goal.owner || 'Equipa'}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center gap-1 font-medium ${prio.color}`}>
                      <Flag className="h-3 w-3" /> {prio.label}
                    </span>
                    {goal.dueDate && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Calendar className="h-3 w-3" /> {String(goal.dueDate).slice(0, 10)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Vista Tabela / Roadmap */
        <div className="ds-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b ds-divider text-[11px] uppercase tracking-wider ds-muted">
                <th className="py-3 px-4">Meta / Objetivo</th>
                <th className="py-3 px-3">Área</th>
                <th className="py-3 px-3">Período</th>
                <th className="py-3 px-3">Responsável</th>
                <th className="py-3 px-3">Progresso</th>
                <th className="py-3 px-3">Estado</th>
                <th className="py-3 px-3">Prazo</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y ds-divider">
              {filteredGoals.map((goal) => {
                const cat = CATEGORY_META[goal.category] || CATEGORY_META.comercial;
                const st = STATUS_META[goal.status] || STATUS_META.planeado;
                const pct = computeProgress(goal);
                return (
                  <tr key={goal.id} className="hover:bg-slate-500/[0.03]">
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-semibold truncate">{goal.title}</p>
                      {goal.description && (
                        <p className="text-[11px] ds-muted truncate">{goal.description}</p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 border ${cat.badge}`}>
                        {cat.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono">{goal.period}</td>
                    <td className="py-3 px-3">{goal.owner}</td>
                    <td className="py-3 px-3 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-500/20 overflow-hidden">
                          <div className={`h-full ${cat.bar}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="font-mono font-semibold w-9 text-right">{pct}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 border ${st.badge}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono ds-muted">
                      {goal.dueDate ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {String(goal.dueDate).slice(0, 10)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(goal)}
                          className="btn btn-ghost btn-icon h-7 w-7"
                          title="Editar"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(goal)}
                          className="btn btn-ghost btn-icon h-7 w-7 text-rose-500"
                          title="Eliminar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: Criar / Editar Meta */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="ds-card w-full max-w-2xl border ds-divider shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b ds-divider flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-sky-400" />
                  <h3 className="text-base font-semibold">
                    {editing ? 'Editar Meta Estratégica' : 'Nova Meta Estratégica'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn btn-ghost btn-icon h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                    Objetivo / Título da Meta *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Ex: Atingir 50 novos clientes empresariais no Q4"
                    className="input w-full text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                    Descrição & Estratégia
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Contexto, critérios de sucesso e ações principais..."
                    className="input w-full text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Área / Categoria
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value as PlanningGoal['category'] })
                      }
                      className="input w-full text-sm"
                    >
                      {Object.entries(CATEGORY_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Período
                    </label>
                    <select
                      value={form.period}
                      onChange={(e) => setForm({ ...form, period: e.target.value })}
                      className="input w-full text-sm"
                    >
                      {PERIOD_OPTIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Estado
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value as PlanningGoal['status'] })
                      }
                      className="input w-full text-sm"
                    >
                      {Object.entries(STATUS_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Responsável
                    </label>
                    <input
                      type="text"
                      value={form.owner}
                      onChange={(e) => setForm({ ...form, owner: e.target.value })}
                      className="input w-full text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Prioridade
                    </label>
                    <select
                      value={form.priority}
                      onChange={(e) =>
                        setForm({ ...form, priority: e.target.value as PlanningGoal['priority'] })
                      }
                      className="input w-full text-sm"
                    >
                      {Object.entries(PRIORITY_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Data Limite
                    </label>
                    <input
                      type="date"
                      value={form.dueDate}
                      onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                      className="input w-full text-sm"
                    />
                  </div>
                </div>

                {/* Métrica Quantitativa */}
                <div className="p-3.5 border ds-divider bg-slate-500/[0.04] grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Valor Atual
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.currentValue}
                      onChange={(e) => setForm({ ...form, currentValue: Number(e.target.value) })}
                      className="input w-full text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Valor Alvo
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={form.targetValue}
                      onChange={(e) => setForm({ ...form, targetValue: Number(e.target.value) })}
                      className="input w-full text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted mb-1">
                      Unidade
                    </label>
                    <input
                      type="text"
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                      placeholder="%, KZ, clientes..."
                      className="input w-full text-sm"
                    />
                  </div>
                </div>

                {/* Marcos / Key Results */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider ds-muted">
                    Marcos / Resultados-Chave (Key Results)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMilestoneTitle}
                      onChange={(e) => setNewMilestoneTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addFormMilestone();
                        }
                      }}
                      placeholder="Ex: Fechar parceria com 3 distribuidores..."
                      className="input flex-1 text-sm"
                    />
                    <button
                      type="button"
                      onClick={addFormMilestone}
                      className="btn btn-secondary text-xs px-3"
                    >
                      Adicionar
                    </button>
                  </div>
                  {form.milestones.length > 0 && (
                    <div className="divide-y ds-divider border ds-divider">
                      {form.milestones.map((ms) => (
                        <div key={ms.id} className="px-3 py-2 flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-xs cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={ms.done}
                              onChange={() =>
                                setForm((f) => ({
                                  ...f,
                                  milestones: f.milestones.map((item) =>
                                    item.id === ms.id ? { ...item, done: !item.done } : item
                                  ),
                                }))
                              }
                            />
                            <span className={`truncate ${ms.done ? 'line-through ds-muted' : ''}`}>
                              {ms.title}
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((f) => ({
                                ...f,
                                milestones: f.milestones.filter((item) => item.id !== ms.id),
                              }))
                            }
                            className="btn btn-ghost btn-icon h-6 w-6 text-rose-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="px-0 pt-3 border-t ds-divider flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="btn btn-secondary text-xs h-9 px-4"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !form.title.trim()}
                    className="btn btn-primary text-xs h-9 px-5 gap-1.5"
                  >
                    {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    <span>{editing ? 'Guardar Alterações' : 'Criar Meta'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      <ConfirmModal
        isOpen={Boolean(confirmDelete)}
        title="Eliminar meta estratégica?"
        description={`A meta "${confirmDelete?.title || ''}" será removida permanentemente.`}
        confirmLabel="Eliminar Meta"
        loading={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <FeedbackPopup
        notice={feedback.open ? { type: feedback.type, title: feedback.title, text: feedback.message } : null}
        onClose={() => setFeedback((f) => ({ ...f, open: false }))}
      />
    </div>
  );
}
