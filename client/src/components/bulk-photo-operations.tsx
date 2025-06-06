import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { Tag, DollarSign, Eye, EyeOff, Loader2, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import type { Photo } from '@shared/schema';

interface BulkPhotoOperationsProps {
  selectedPhotos: Photo[];
  onComplete: () => void;
  onClose: () => void;
}

export function BulkPhotoOperations({ selectedPhotos, onComplete, onClose }: BulkPhotoOperationsProps) {
  const [operation, setOperation] = useState<string>('none');
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const { toast } = useToast();

  const [bulkData, setBulkData] = useState({
    price: '',
    tags: '',
    watermarkText: '',
    watermarkPosition: 'bottom-right',
    visibility: 'public'
  });

  const handleBulkOperation = async () => {
    if (operation === 'none' || selectedPhotos.length === 0) return;

    setProcessing(true);
    setProgress(0);

    try {
      const total = selectedPhotos.length;
      let completed = 0;

      for (const photo of selectedPhotos) {
        let updateData: any = {};

        switch (operation) {
          case 'update-price':
            if (bulkData.price) {
              updateData.price = bulkData.price;
            }
            break;

          case 'add-tags':
            if (bulkData.tags) {
              const newTags = bulkData.tags.split(',').map(tag => tag.trim());
              const existingTags = photo.tags || [];
              updateData.tags = Array.from(new Set([...existingTags, ...newTags]));
            }
            break;

          case 'update-visibility':
            updateData.isPublic = bulkData.visibility === 'public';
            break;

          case 'add-watermark':
            if (bulkData.watermarkText) {
              await apiRequest('POST', `/api/photos/${photo.id}/watermark`, {
                watermarkText: bulkData.watermarkText,
                position: bulkData.watermarkPosition,
                opacity: 0.7
              });
            }
            break;

          case 'delete':
            await apiRequest('DELETE', `/api/photos/${photo.id}`);
            break;
        }

        if (operation !== 'add-watermark' && operation !== 'delete' && Object.keys(updateData).length > 0) {
          await apiRequest('PATCH', `/api/photos/${photo.id}`, updateData);
        }

        completed++;
        setProgress((completed / total) * 100);
      }

      toast({
        title: "Success",
        description: `Bulk operation completed for ${selectedPhotos.length} photos`,
      });

      onComplete();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to complete bulk operation",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
      setProgress(0);
    }
  };

  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tag className="w-5 h-5" />
          Bulk Operations
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Apply changes to {selectedPhotos.length} selected photos
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>Operation</Label>
          <Select value={operation} onValueChange={setOperation}>
            <SelectTrigger>
              <SelectValue placeholder="Select operation" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Select operation</SelectItem>
              <SelectItem value="update-price">Update Price</SelectItem>
              <SelectItem value="add-tags">Add Tags</SelectItem>
              <SelectItem value="update-visibility">Update Visibility</SelectItem>
              <SelectItem value="add-watermark">Add Watermark</SelectItem>
              <SelectItem value="delete">Delete Photos</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {operation === 'update-price' && (
          <div>
            <Label>New Price (ZAR)</Label>
            <Input
              type="number"
              step="0.01"
              value={bulkData.price}
              onChange={(e) => setBulkData({ ...bulkData, price: e.target.value })}
              placeholder="250.00"
            />
          </div>
        )}

        {operation === 'add-tags' && (
          <div>
            <Label>Tags (comma-separated)</Label>
            <Input
              value={bulkData.tags}
              onChange={(e) => setBulkData({ ...bulkData, tags: e.target.value })}
              placeholder="nature, wildlife, birds"
            />
          </div>
        )}

        {operation === 'update-visibility' && (
          <div>
            <Label>Visibility</Label>
            <Select value={bulkData.visibility} onValueChange={(value) => setBulkData({ ...bulkData, visibility: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="public">Public</SelectItem>
                <SelectItem value="private">Private</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {operation === 'add-watermark' && (
          <div className="space-y-3">
            <div>
              <Label>Watermark Text</Label>
              <Input
                value={bulkData.watermarkText}
                onChange={(e) => setBulkData({ ...bulkData, watermarkText: e.target.value })}
                placeholder="© Your Name"
              />
            </div>
            <div>
              <Label>Position</Label>
              <Select value={bulkData.watermarkPosition} onValueChange={(value) => setBulkData({ ...bulkData, watermarkPosition: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="top-left">Top Left</SelectItem>
                  <SelectItem value="top-right">Top Right</SelectItem>
                  <SelectItem value="bottom-left">Bottom Left</SelectItem>
                  <SelectItem value="bottom-right">Bottom Right</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {operation === 'delete' && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <p className="text-sm text-red-800">
              Warning: This will permanently delete {selectedPhotos.length} photos. This action cannot be undone.
            </p>
          </div>
        )}

        {processing && (
          <div className="space-y-2">
            <Progress value={progress} className="w-full" />
            <p className="text-sm text-muted-foreground text-center">
              Processing... {Math.round(progress)}%
            </p>
          </div>
        )}

        <div className="flex gap-2 pt-4">
          <Button
            onClick={handleBulkOperation}
            disabled={operation === 'none' || processing}
            className="flex-1"
          >
            {processing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processing
              </>
            ) : (
              `Apply to ${selectedPhotos.length} Photos`
            )}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={processing}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}