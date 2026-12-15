import { useState } from 'react'
import BlendiTerrenosMap from '@/components/BlendiTerrenosMap'
import TerrenoSheet from '@/components/TerrenoSheet'
import type { Terreno } from '@/types/terreno'

export default function BlendiTerrenos() {
  const [selectedTerreno, setSelectedTerreno] = useState<Terreno | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const handleSelectPipelineTerreno = (terreno: Terreno) => {
    setSelectedTerreno(terreno)
    setSheetOpen(true)
  }

  return (
    <div className="relative w-full h-[calc(100vh-80px)] overflow-hidden bg-slate-950">
      <BlendiTerrenosMap onSelectPipelineTerreno={handleSelectPipelineTerreno} />

      {selectedTerreno && (
        <TerrenoSheet
          terreno={selectedTerreno}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          onUpdated={(updated) => setSelectedTerreno(updated)}
        />
      )}
    </div>
  )
}
