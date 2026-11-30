import { useId, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import type { Module, ModuleInput, moduleResult } from '../../api/modules';

// Mêmes limites que la validation du serveur (modules.validation.ts)
const TITLE_MAX = 200;
const DESCRIPTION_MAX = 2000;

interface ModuleFormProps {
  initial?: Module;
  submitLabel: string;
  onSubmit: (input: ModuleInput) => Promise<moduleResult<Module | null>>;   // renvoie la réponse du serveur
  onCancel?: () => void;
}

export default function ModuleForm({ initial, submitLabel, onSubmit, onCancel }: ModuleFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const id = useId();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    const result = await onSubmit({ title, description });
    setSubmitting(false);

    if (!result.ok) {
      // le message du serveur, et les champs en erreur en rouge
      setError(result.message);
      setFieldErrors(result.fields);
      return;
    }
    if (!initial) {
      setTitle('');
      setDescription('');
    }
  };

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {error && <p role="alert" className="message message--error">{error}</p>}

      <label htmlFor={`${id}-title`}>Titre<span className="required">*</span></label>
      <input
        id={`${id}-title`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={TITLE_MAX}
        required
        autoComplete="off"
        placeholder="Ex : Introduction à la sécurité web"
        className={fieldErrors.title ? 'is-invalid' : ''}
        aria-invalid={Boolean(fieldErrors.title)}
      />
      <div className="fieldFooter">
        <span className="fieldError">{fieldErrors.title}</span>
        <span className={`charCount ${title.length >= TITLE_MAX ? 'charCount--limit' : ''}`}>{title.length}/{TITLE_MAX}</span>
      </div>

      <label htmlFor={`${id}-description`}>Description<span className="optional">(facultative)</span></label>
      <textarea
        id={`${id}-description`}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={DESCRIPTION_MAX}
        rows={4}
        placeholder="De quoi parle ce module ?"
        className={fieldErrors.description ? 'is-invalid' : ''}
        aria-invalid={Boolean(fieldErrors.description)}
      />
      {fieldErrors.description && (
        <div className="fieldFooter"><span className="fieldError">{fieldErrors.description}</span></div>
      )}

      <div className="formActions">
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>Annuler</button>
        )}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? <><Loader2 className="spin" />Enregistrement...</> : submitLabel}
        </button>
      </div>
    </form>
  );
}
