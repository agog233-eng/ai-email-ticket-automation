import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Card, EmptyState, Button } from '../components/ui';

export default function NotFoundPage() {
  return (
    <Card>
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you are looking for does not exist."
        action={
          <Button as={Link} to="/" variant="primary">
            Back to Overview
          </Button>
        }
        className="py-20"
      />
    </Card>
  );
}
