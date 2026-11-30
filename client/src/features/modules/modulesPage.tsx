import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import ModuleCard from './moduleCard';
import ModuleForm from './moduleForm';
import { createModule, deleteModule, fetchModules, updateModule, type Module, type ModuleInput } from '../../api/modules';
import Menu from '../../components/menu';

export default function ModulesPage() {
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Le formulaire s'ouvre dans le panneau de droite : création, ou modification d'un module (son id)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchModules().then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setModules(result.datas);
      } else {
        setError(result.message);
      }
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  // Le résultat est renvoyé au formulaire, qui affiche les erreurs s'il y en a
  const handleCreate = async (input: ModuleInput) => {
    const result = await createModule(input);
    const created = result.datas;
    if (created) {
      setModules((current) => [created, ...current]);
      setCreating(false);
    }
    return result;
  };

  const handleUpdate = async (id: number, input: ModuleInput) => {
    const result = await updateModule(id, input);
    const updated = result.datas;
    if (updated) {
      setModules((current) => current.map((m) => (m.id === id ? updated : m)));
      setEditingId(null);
    }
    return result;
  };

  const handleDelete = async (module: Module) => {
    if (!window.confirm(`Supprimer le module « ${module.title} » ?`)) return;
    setError(null);
    const result = await deleteModule(module.id);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setModules((current) => current.filter((m) => m.id !== module.id));
  };

  const openCreate = () => {
    setEditingId(null);
    setCreating(true);
  };

  const openEdit = (id: number) => {
    setCreating(false);
    setEditingId(id);
  };

  const closePanel = () => {
    setCreating(false);
    setEditingId(null);
  };

  const editing = modules.find((m) => m.id === editingId);
  const panelOpen = creating || editing !== undefined;

  const mine = modules.filter((m) => m.isOwner).length;

  return (
    <div className="page">
      <Menu />
      <div className='rightBloc'>
        <main className="cl-page">
          <header className="cl-header">
            <p className="cl-eyebrow">Enseignant</p>
            <h1 className="cl-title">Modules</h1>
            <p className="cl-subtitle">{modules.length} modules · dont {mine} à vous</p>
          </header>

          {error && <p role="alert" className="cl-error">{error}</p>}
          {loading && <p className="cl-subtitle">Chargement…</p>}

          <ul className="cl-list">
            <li>
              <button type="button" className="cl-add" onClick={openCreate}>+ Nouveau module</button>
            </li>

            {!loading && modules.length === 0 && <li className="cl-subtitle">Aucun module pour l'instant.</li>}

            {modules.map((module) => (
              <li key={module.id}>
                <ModuleCard
                  module={module}
                  onEdit={() => openEdit(module.id)}
                  onDelete={() => handleDelete(module)}
                />
              </li>
            ))}
          </ul>
        </main>

        {/* Panneau de droite (comme « Créer une classe ») : créer ou modifier un module */}
        <div className={`rightContent ${panelOpen ? 'display' : ''}`}>
          <h1>
            {editing ? 'Modifier le module' : 'Créer un module'}
            <button type="button" className="btn btn-icon" onClick={closePanel} aria-label="Fermer"><X /></button>
          </h1>
          <p className="formSubtitle">
            {editing ? 'Modifiez le titre ou la description du module.' : 'Vous pourrez ensuite y ajouter des leçons et l\u2019attribuer à vos classes.'}
          </p>
          {/* key : le formulaire repart de zéro à chaque ouverture */}
          {panelOpen && (
            <ModuleForm
              key={editing ? editing.id : 'new'}
              initial={editing}
              submitLabel={editing ? 'Enregistrer' : 'Créer le module'}
              onSubmit={(input) => (editing ? handleUpdate(editing.id, input) : handleCreate(input))}
              onCancel={closePanel}
            />
          )}
        </div>
      </div>
    </div>
  );
}
