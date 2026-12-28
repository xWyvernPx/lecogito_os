
import React, { useState, useEffect } from 'react';
import { BlogHome } from './blog/BlogHome';
import { BlogArchive } from './blog/BlogArchive';
import { BlogEditor } from './blog/BlogEditor';
import { BlogDetail } from './blog/BlogDetail';
import { BlogSettings } from './blog/BlogSettings';
import { ReviewPage } from './blog/ReviewPage';
import { BLOG_POSTS } from './blog/data';
import type { BlogPost } from './blog/utils';
import { blogDtoToPost, DEFAULT_BLOG_CRITERIA, DEFAULT_SEARCH_REQUEST } from './blog/utils';
import { useBlogSearch } from '@/services';
import { useOSStore } from '@/features/os/stores/os-store';
import { WindowDef, ContentItem } from '../../types';
import { useLocalFlipbookStore } from './blog/flipbook/store';
import type { BlogEditorMode } from './blog/hooks/use-blog-editor';

interface BlogNewsProps {
    win: WindowDef;
    contentItem: ContentItem;
}

// Extend ContentItem type locally if needed or rely on loose typing
interface BlogContentItem extends ContentItem {
    postId?: string;
    view?: 'HOME' | 'ARCHIVE' | 'EDITOR';
}

type ViewState = 'HOME' | 'ARCHIVE' | 'EDITOR' | 'READ' | 'SETTINGS' | 'REVIEW';

export const BlogNews: React.FC<BlogNewsProps> = ({ win, contentItem }) => {
    const item = contentItem as BlogContentItem;
    
    const [view, setView] = useState<ViewState>('HOME');
    const [activePost, setActivePost] = useState<BlogPost | null>(null);
    const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
    const [editorInitialMode, setEditorInitialMode] = useState<BlogEditorMode | undefined>(undefined);

    const { currentUser } = useOSStore();
    const isAdmin = currentUser?.type === 'admin';
    const localFlipbooks = useLocalFlipbookStore(s => s.localFlipbooks);

    // Fetch API posts (needed for deep link resolution)
    const { data: blogsData } = useBlogSearch(DEFAULT_BLOG_CRITERIA, DEFAULT_SEARCH_REQUEST);

    // Deep Linking Handler
    useEffect(() => {
        if (!item.postId) {
            if (item.view) setView(item.view);
            return;
        }
        // Try local flipbooks first, then mock data, then API data
        const localFlipbook = localFlipbooks.find(
            p => p.id === item.postId || p.uuid === item.postId
        );
        if (localFlipbook) {
            setActivePost(localFlipbook);
            setView('READ');
            return;
        }
        const mockPost = BLOG_POSTS.find(p => p.id === item.postId);
        if (mockPost) {
            setActivePost(mockPost);
            setView('READ');
            return;
        }
        // Look up in API data (may be delayed until blogsData loads)
        const apiPost = blogsData?.rows?.map(blogDtoToPost).find(
            p => p.id === item.postId || p.uuid === item.postId
        );
        if (apiPost) {
            setActivePost(apiPost);
            setView('READ');
        }
    }, [item.postId, item.view, blogsData, localFlipbooks]);

    const handleEditPost = (post: BlogPost) => {
        setEditingPost(post);
        setEditorInitialMode(undefined);
        setView('EDITOR');
    };

    const handleComposeFlipbook = () => {
        setEditingPost(null);
        setEditorInitialMode('FLIPBOOK');
        setView('EDITOR');
    };

    const handleReadPost = (post: BlogPost) => {
        setActivePost(post);
        setView('READ');
    };

    if (view === 'EDITOR') {
        return (
            <BlogEditor 
                editPost={editingPost ?? undefined}
                initialMode={editorInitialMode}
                onCancel={() => { setEditingPost(null); setEditorInitialMode(undefined); setView('ARCHIVE'); }} 
                onPublish={() => {
                    setEditingPost(null);
                    setEditorInitialMode(undefined);
                    setView('ARCHIVE');
                }}
                onOpenReviewPage={() => setView('REVIEW')}
            />
        );
    }

    if (view === 'REVIEW' && editingPost) {
        return (
            <ReviewPage
                post={editingPost}
                onBack={() => setView('EDITOR')}
            />
        );
    }

    if (view === 'SETTINGS') {
        if (!isAdmin) {
            // Redirect non-admins away silently
            setView('ARCHIVE');
            return null;
        }
        return (
            <BlogSettings 
                onBack={() => setView('ARCHIVE')} 
            />
        );
    }

    if (view === 'ARCHIVE') {
        return (
            <BlogArchive 
                onBack={() => setView('HOME')} 
                onCompose={() => { setEditingPost(null); setEditorInitialMode('BLOCK'); setView('EDITOR'); }}
                onComposeFlipbook={handleComposeFlipbook}
                onSettings={() => setView('SETTINGS')}
                onPostClick={handleReadPost}
                onEditPost={handleEditPost}
            />
        );
    }

    if (view === 'READ' && activePost) {
        return (
            <BlogDetail 
                post={activePost} 
                onBack={() => setView('ARCHIVE')}
                winId={win.id}
            />
        );
    }

    return (
        <BlogHome 
            onNavigateToArchive={() => setView('ARCHIVE')} 
            onPostClick={handleReadPost}
            onComposeFlipbook={handleComposeFlipbook}
        />
    );
};
