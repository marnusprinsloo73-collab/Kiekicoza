import { useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DataPersistenceManager } from '@/lib/data-persistence';
import { useToast } from '@/hooks/use-toast';

export function useDataPersistence() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Save critical data automatically
  const saveData = useCallback((key: string, data: any) => {
    DataPersistenceManager.saveData(key, data);
  }, []);

  // Load data with fallback
  const loadData = useCallback((key: string) => {
    return DataPersistenceManager.loadData(key);
  }, []);

  // Handle app updates with data backup
  const handleAppUpdate = useCallback(async () => {
    try {
      await DataPersistenceManager.backupToIndexedDB();
      toast({
        title: "Data Backed Up",
        description: "Your data has been safely backed up before the update.",
      });
    } catch (error) {
      console.error('Backup failed:', error);
      toast({
        title: "Backup Warning",
        description: "Unable to backup data. Please manually export if needed.",
        variant: "destructive"
      });
    }
  }, [toast]);

  // Export data for manual backup
  const exportData = useCallback(() => {
    try {
      const data = DataPersistenceManager.exportData();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kieki-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast({
        title: "Data Exported",
        description: "Your data has been downloaded as a backup file.",
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Unable to export data. Please try again.",
        variant: "destructive"
      });
    }
  }, [toast]);

  // Import data from backup file
  const importData = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const jsonData = e.target?.result as string;
        const success = DataPersistenceManager.importData(jsonData);
        
        if (success) {
          queryClient.invalidateQueries();
          toast({
            title: "Data Imported",
            description: "Your backup has been restored successfully.",
          });
        } else {
          toast({
            title: "Import Failed",
            description: "Invalid backup file format.",
            variant: "destructive"
          });
        }
      } catch (error) {
        toast({
          title: "Import Error",
          description: "Unable to read backup file.",
          variant: "destructive"
        });
      }
    };
    reader.readAsText(file);
  }, [queryClient, toast]);

  // Auto-sync when online
  useEffect(() => {
    const handleOnline = () => {
      DataPersistenceManager.syncWithServer();
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Backup before page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      DataPersistenceManager.backupToIndexedDB();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  return {
    saveData,
    loadData,
    exportData,
    importData,
    handleAppUpdate
  };
}