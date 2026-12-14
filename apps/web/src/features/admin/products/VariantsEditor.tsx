import {
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { MAX_VARIANTS_PER_PRODUCT } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { CheckboxField } from '../../../components/ui/CheckboxField';
import { TextField } from '../../../components/ui/TextField';
import { PlusIcon, TrashIcon } from '../../../components/ui/icons';
import { emptyVariant, type ProductFormValues } from './product-form';

type VariantsEditorProps = {
  control: Control<ProductFormValues>;
  register: UseFormRegister<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
};

/**
 * Lista editável de variações. O useFieldArray cuida de adicionar e remover linhas
 * mantendo o react-hook-form sabendo de cada campo (variants.0.color, variants.1.stock...).
 */
export function VariantsEditor({ control, register, errors }: VariantsEditorProps) {
  const { fields, append, remove } = useFieldArray({ control, name: 'variants' });
  // Erro da lista inteira (ex.: "Cadastre pelo menos uma variação")
  const listError = errors.variants?.message ?? errors.variants?.root?.message;

  return (
    <div className="flex flex-col gap-4">
      {listError && <Alert>{listError}</Alert>}

      <ol className="flex flex-col gap-3">
        {fields.map((field, index) => {
          const fieldErrors = errors.variants?.[index];
          return (
            <li key={field.id} className="rounded-xl border border-stone-200 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-stone-700">Variação {index + 1}</p>
                <button
                  type="button"
                  onClick={() => remove(index)}
                  disabled={fields.length === 1}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent"
                  aria-label={`Remover variação ${index + 1}`}
                >
                  <TrashIcon className="size-4" /> Remover
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <TextField
                  label="Cor"
                  placeholder="Ex.: Dourado"
                  error={fieldErrors?.color?.message}
                  {...register(`variants.${index}.color`)}
                />
                <TextField
                  label="Tamanho"
                  placeholder="Ex.: 16"
                  error={fieldErrors?.size?.message}
                  {...register(`variants.${index}.size`)}
                />
                <TextField
                  label="Modelo"
                  placeholder="Ex.: Argola"
                  error={fieldErrors?.model?.message}
                  {...register(`variants.${index}.model`)}
                />
                <TextField
                  label="Estoque"
                  inputMode="numeric"
                  error={fieldErrors?.stock?.message}
                  {...register(`variants.${index}.stock`)}
                />
                <TextField
                  label="Código (SKU)"
                  placeholder="Automático"
                  className="col-span-2 sm:col-span-1"
                  error={fieldErrors?.sku?.message}
                  {...register(`variants.${index}.sku`)}
                />
              </div>

              <CheckboxField
                className="mt-4"
                label="Disponível para venda"
                description="Desmarque para esconder só esta variação da vitrine."
                {...register(`variants.${index}.isActive`)}
              />
            </li>
          );
        })}
      </ol>

      <div>
        <Button
          variant="secondary"
          onClick={() => append(emptyVariant())}
          disabled={fields.length >= MAX_VARIANTS_PER_PRODUCT}
        >
          <PlusIcon className="size-5" /> Adicionar variação
        </Button>
      </div>
    </div>
  );
}
