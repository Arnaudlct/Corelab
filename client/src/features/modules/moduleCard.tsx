import { Link } from 'react-router';
import type { Module } from '../../api/modules';

interface ModuleCardProps {
  module: Module;
  onEdit: () => void;
  onDelete: () => void;
}

// Une ligne de la liste, comme dans l'écran 33 du Figma
export default function ModuleCard({ module, onEdit, onDelete }: ModuleCardProps) {
  return (
    <article className="cl-row">
      <span className="cl-row__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M12 3 3 8l9 5 9-5-9-5Z" />
          <path d="m3 13 9 5 9-5" />
        </svg>
      </span>

      <div className="cl-row__body">
        <h3 className="cl-row__title">{module.title}</h3>
        <p className="cl-row__meta">
          {module.isOwner ? 'Créé par vous' : "Module d'un collègue"}
          {module.description && ` · ${module.description}`}
        </p>
      </div>

      {module.isOwner && (
        <div className="cl-row__actions">
          <Link className="cl-button" to={`/teacher/modules/${module.id}/lessons`}>Leçons</Link>
          <button type="button" className="cl-button" onClick={onEdit}>Modifier</button>
          <button type="button" className="cl-button cl-button--danger" onClick={onDelete}>Supprimer</button>
        </div>
      )}
    </article>
  );
}
