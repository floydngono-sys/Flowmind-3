import { useState, useEffect } from 'react';
import { X, Trash2, Copy, ChevronDown, Edit2, FolderOpen, Download, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Subtask } from '../../hooks/useAutoDecomposition';
import { CategoryManager } from './CategoryManager';

type DecompositionTemplate = {
  id: string;
  name: string;
  description: string | null;
  subtasks_json: Subtask[];
  category_id: string | null;
  created_at: string;
  usage_count: number;
  last_used_at: string | null;
};

type Category = {
  id: string;
  name: string;
  color: string | null;
};

type Props = {
  onSelectTemplate: (subtasks: Subtask[]) => void;
  onClose: () => void;
};

export function TemplateManager({ onSelectTemplate, onClose }: Props) {
  const [templates, setTemplates] = useState<DecompositionTemplate[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<DecompositionTemplate | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<string | null>(null);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'usage' | 'name'>('recent');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [templatesRes, categoriesRes] = await Promise.all([
        supabase
          .from('decomposition_templates')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('template_categories')
          .select('*')
          .order('name', { ascending: true })
      ]);

      if (templatesRes.error) throw templatesRes.error;
      if (categoriesRes.error) throw categoriesRes.error;

      setTemplates(templatesRes.data || []);
      setCategories(categoriesRes.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const { error: err } = await supabase
        .from('decomposition_templates')
        .delete()
        .eq('id', id);

      if (err) throw err;
      setTemplates(templates.filter(t => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete template');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDuplicate = async (template: DecompositionTemplate) => {
    try {
      const newTemplate = {
        name: `${template.name} (Copy)`,
        description: template.description,
        subtasks_json: template.subtasks_json,
        category_id: template.category_id
      };

      const { data, error: err } = await supabase
        .from('decomposition_templates')
        .insert([newTemplate])
        .select();

      if (err) throw err;
      if (data) {
        setTemplates([data[0], ...templates]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to duplicate template');
    }
  };

  const startEdit = (template: DecompositionTemplate) => {
    setEditingTemplate(template);
    setEditName(template.name);
    setEditDescription(template.description || '');
    setEditCategory(template.category_id);
  };

  const handleSaveEdit = async () => {
    if (!editingTemplate) return;

    try {
      const { error: err } = await supabase
        .from('decomposition_templates')
        .update({
          name: editName,
          description: editDescription || null,
          category_id: editCategory,
          updated_at: new Date().toISOString()
        })
        .eq('id', editingTemplate.id);

      if (err) throw err;

      setTemplates(templates.map(t =>
        t.id === editingTemplate.id
          ? { ...t, name: editName, description: editDescription || null, category_id: editCategory }
          : t
      ));
      setEditingTemplate(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save template');
    }
  };

  const handleExport = () => {
    const exportData = {
      templates: filteredTemplates.map(t => ({
        name: t.name,
        description: t.description,
        subtasks_json: t.subtasks_json,
        category: t.category_id ? getCategoryName(t.category_id) : null
      })),
      exportedAt: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flowmind-templates-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (!data.templates || !Array.isArray(data.templates)) {
        throw new Error('Invalid template file format');
      }

      const templatesToInsert = data.templates.map((t: any) => ({
        name: t.name,
        description: t.description,
        subtasks_json: t.subtasks_json,
        category_id: null
      }));

      const { data: inserted, error: err } = await supabase
        .from('decomposition_templates')
        .insert(templatesToInsert)
        .select();

      if (err) throw err;
      if (inserted) {
        setTemplates([...inserted, ...templates]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import templates');
    }

    event.target.value = '';
  };

  const filteredTemplates = templates
    .filter(t => {
      const matchesSearch = t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory = !selectedCategory || t.category_id === selectedCategory;
      return matchesSearch && matchesCategory;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'usage':
          return b.usage_count - a.usage_count;
        case 'name':
          return a.name.localeCompare(b.name);
        case 'recent':
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });

  const getCategoryName = (categoryId: string | null) => {
    if (!categoryId) return undefined;
    return categories.find(c => c.id === categoryId)?.name;
  };

  const handleUseTemplate = async (template: DecompositionTemplate) => {
    try {
      const { error: err } = await supabase
        .from('decomposition_templates')
        .update({
          usage_count: template.usage_count + 1,
          last_used_at: new Date().toISOString()
        })
        .eq('id', template.id);

      if (err) throw err;

      setTemplates(templates.map(t =>
        t.id === template.id
          ? { ...t, usage_count: t.usage_count + 1, last_used_at: new Date().toISOString() }
          : t
      ));
    } catch (err) {
      console.error('Failed to update usage stats:', err);
    }

    onSelectTemplate(template.subtasks_json);
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-8">
          <div className="flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-500 border-t-transparent" />
          </div>
        </div>
      </div>
    );
  }

  if (showCategoryManager) {
    return (
      <CategoryManager
        onClose={() => setShowCategoryManager(false)}
        onUpdate={fetchData}
      />
    );
  }

  if (editingTemplate) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900">Edit Template</h2>
            <button
              onClick={() => setEditingTemplate(null)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Template Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Description</label>
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">Category</label>
              <select
                value={editCategory || ''}
                onChange={(e) => setEditCategory(e.target.value || null)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">No Category</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div className="pt-4 flex gap-2">
              <button
                onClick={handleSaveEdit}
                className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Save Changes
              </button>
              <button
                onClick={() => setEditingTemplate(null)}
                className="flex-1 bg-gray-200 text-gray-900 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col">
          <div className="p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
            <h2 className="text-2xl font-bold text-gray-900">Template Library</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowCategoryManager(true)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                title="Manage categories"
              >
                <FolderOpen size={20} />
              </button>
              <label className="p-2 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer" title="Import templates">
                <Upload size={20} />
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImport}
                  className="hidden"
                />
              </label>
              <button
                onClick={handleExport}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                title="Export templates"
                disabled={filteredTemplates.length === 0}
              >
                <Download size={20} />
              </button>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={24} />
              </button>
            </div>
          </div>

          <div className="p-6 border-b border-gray-200 space-y-4">
            <div className="flex gap-3">
              <input
                type="text"
                placeholder="Search templates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'recent' | 'usage' | 'name')}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="recent">Most Recent</option>
                <option value="usage">Most Used</option>
                <option value="name">Name A-Z</option>
              </select>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`px-3 py-1 rounded-full text-sm whitespace-nowrap transition-colors ${
                  selectedCategory === null
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1 rounded-full text-sm whitespace-nowrap transition-colors ${
                    selectedCategory === cat.id
                      ? 'text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                  style={selectedCategory === cat.id && cat.color ? { backgroundColor: cat.color } : undefined}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg mb-4">
                <p className="text-red-700 text-sm">{error}</p>
              </div>
            )}

            {filteredTemplates.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500 mb-2">
                  {templates.length === 0 ? 'No templates saved yet' : 'No matching templates'}
                </p>
                <p className="text-gray-400 text-sm">
                  {templates.length === 0
                    ? 'Create a plan and save it as a template to get started'
                    : 'Try adjusting your search or filters'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTemplates.map(template => (
                  <div
                    key={template.id}
                    className="border border-gray-200 rounded-lg overflow-hidden hover:border-blue-300 transition-colors"
                  >
                    <button
                      onClick={() => setExpandedId(expandedId === template.id ? null : template.id)}
                      className="w-full p-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                    >
                      <div className="text-left flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-gray-900">{template.name}</h3>
                          {template.category_id && (
                            <span
                              className="px-2 py-1 text-xs rounded-full text-white"
                              style={{
                                backgroundColor: categories.find(c => c.id === template.category_id)?.color || '#3B82F6'
                              }}
                            >
                              {getCategoryName(template.category_id)}
                            </span>
                          )}
                        </div>
                        {template.description && (
                          <p className="text-sm text-gray-600 mt-1">{template.description}</p>
                        )}
                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                          <span>{template.subtasks_json.length} tasks</span>
                          {template.usage_count > 0 && (
                            <span>• Used {template.usage_count} time{template.usage_count !== 1 ? 's' : ''}</span>
                          )}
                        </div>
                      </div>
                      <ChevronDown
                        size={20}
                        className={`text-gray-400 transition-transform ${
                          expandedId === template.id ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {expandedId === template.id && (
                      <div className="border-t border-gray-200 bg-gray-50 p-4 space-y-3">
                        <div className="space-y-2">
                          {template.subtasks_json.map((task, idx) => (
                            <div key={idx} className="text-sm">
                              <p className="font-medium text-gray-900">{task.title}</p>
                              <p className="text-gray-600">{task.estimated_duration} min</p>
                            </div>
                          ))}
                        </div>

                        <div className="flex gap-2 pt-4 border-t border-gray-200">
                          <button
                            onClick={() => handleUseTemplate(template)}
                            className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            <Copy size={16} />
                            Use Template
                          </button>
                          <button
                            onClick={() => startEdit(template)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit template"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button
                            onClick={() => handleDuplicate(template)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Duplicate template"
                          >
                            <Copy size={18} />
                          </button>
                          <button
                            onClick={() => handleDelete(template.id)}
                            disabled={deletingId === template.id}
                            className="p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
                            title="Delete template"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
