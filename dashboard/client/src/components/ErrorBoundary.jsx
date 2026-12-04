import { Component } from 'react';
import { Card, ErrorState } from './ui';

/**
 * Catches unexpected render errors in one page so the sidebar and top bar keep working.
 * Also covers a failed lazy page download (e.g. the dev server was restarted).
 */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error('[ui] Page crashed:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunk = /dynamically imported module|Failed to fetch|Loading chunk/i.test(
      String(this.state.error?.message),
    );
    return (
      <Card>
        <ErrorState
          title={chunk ? 'This page could not be loaded' : 'Something went wrong on this page'}
          message={
            chunk
              ? 'The app was probably updated or the dev server restarted. Reload the page.'
              : 'An unexpected error happened while showing this page. Reloading usually helps.'
          }
          onRetry={() => window.location.reload()}
          className="py-20"
        />
      </Card>
    );
  }
}
