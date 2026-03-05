import { useState, useEffect } from 'react';
import { Plus, X, Tag as TagIcon } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

type Tag = {
  id: string;
  name: string;
  color: string;
};

type Props = {
  selectedTag?: string;
  onSelectTag: (tag: string) => void;
};

export function TagManager({ selectedTag, onSelectTag }: Props) {
  const { user } = useAuth();
  const [tags, setTags] = useState<Tag[]>([]);
  const [showAddTag, setShowAddTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#3B82F6');

  const defaultColors = [
    '#3B82F6',
    '#10B981',
    '#F59E0B',
    '#EF4444',
    '#8B5CF6',
    '#EC4899',
    '#06B6D4',
    '#84CC16',
  ];

  useEffect(() => {
    if (user) {
      loadTags();
    }
  }, [user]);

  const loadTags = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('tags')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error loading tags:', error);
      return;
    }

    setTags(data || []);
  };

  const addTag = async () => {
    if (!user || !newTagName.trim()) return;

    const { error } = await supabase
      .from('tags')
      .insert({
        user_id: user.id,
        name: newTagName.trim(),
        color: newTagColor,
      });

    if (error) {
      console.error('Error adding tag:', error);
      return;
    }

    setNewTagName('');
    setNewTagColor('#3B82F6');
    setShowAddTag(false);
    loadTags();
  };

  const deleteTag = async (tagId: string) => {
    await supabase
      .from('tags')
      .delete()
      .eq('id', tagId);

    loadTags();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TagIcon size={20} className="text-gray-600" />
          <h3 className="font-medium text-gray-900">Tags</h3>
        </div>
        <button
          onClick={() => setShowAddTag(!showAddTag)}
          className="p-1 text-gray-600 hover:bg-gray-100 rounded transition-colors"
        >
          <Plus size={20} />
        </button>
      </div>

      {showAddTag && (
        <div className="p-3 bg-gray-50 rounded-lg space-y-3">
          <input
            type="text"
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addTag()}
            placeholder="Tag name"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            autoFocus
          />
          <div className="flex gap-2">
            {defaultColors.map((color) => (
              <button
                key={color}
                onClick={() => setNewTagColor(color)}
                className={`w-6 h-6 rounded-full transition-transform ${
                  newTagColor === color ? 'scale-110 ring-2 ring-offset-2 ring-gray-400' : ''
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={addTag}
              className="px-3 py-1.5 bg-blue-600 text-white rounded text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Add
            </button>
            <button
              onClick={() => {
                setShowAddTag(false);
                setNewTagName('');
              }}
              className="px-3 py-1.5 border border-gray-300 rounded text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onSelectTag('')}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            !selectedTag
              ? 'bg-gray-900 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          All
        </button>
        {tags.map((tag) => (
          <div
            key={tag.id}
            className={`group flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              selectedTag === tag.name
                ? 'ring-2 ring-offset-2'
                : 'hover:opacity-80'
            }`}
            style={{
              backgroundColor: selectedTag === tag.name ? tag.color : `${tag.color}20`,
              color: selectedTag === tag.name ? 'white' : tag.color,
              boxShadow: selectedTag === tag.name ? `0 0 0 2px white, 0 0 0 4px ${tag.color}` : 'none',
            }}
            onClick={() => onSelectTag(tag.name)}
          >
            <span>{tag.name}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                deleteTag(tag.id);
              }}
              className="opacity-0 group-hover:opacity-100 hover:scale-110 transition-all"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
