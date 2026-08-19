'use client'

import { useRef } from 'react'
import { TransformWrapper, TransformComponent, useControls } from 'react-zoom-pan-pinch'
import { Button } from '@/components/ui/button'
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react'

function Controls() {
  const { zoomIn, zoomOut, resetTransform } = useControls()
  return (
    <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
      <Button size="icon" variant="secondary" className="h-7 w-7 shadow-md" onClick={() => zoomIn()}>
        <ZoomIn className="h-3.5 w-3.5" />
      </Button>
      <Button size="icon" variant="secondary" className="h-7 w-7 shadow-md" onClick={() => zoomOut()}>
        <ZoomOut className="h-3.5 w-3.5" />
      </Button>
      <Button size="icon" variant="secondary" className="h-7 w-7 shadow-md" onClick={() => resetTransform()}>
        <RotateCcw className="h-3 w-3" />
      </Button>
    </div>
  )
}

interface ImageViewerProps { url: string; alt: string }

export default function ImageViewer({ url, alt }: ImageViewerProps) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-muted/30 dark:bg-muted/10 flex items-center justify-center">
      <TransformWrapper
        initialScale={1}
        minScale={0.2}
        maxScale={8}
        centerOnInit
        wheel={{ step: 0.1 }}
        doubleClick={{ mode: 'zoomIn', step: 0.7 }}
      >
        <Controls />
        <TransformComponent
          wrapperStyle={{ width: '100%', height: '100%' }}
          contentStyle={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={alt}
            className="max-w-none select-none"
            style={{ maxHeight: '80vh', objectFit: 'contain' }}
            draggable={false}
          />
        </TransformComponent>
      </TransformWrapper>
      <p className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] text-muted-foreground/60 pointer-events-none select-none">
        Scroll or pinch to zoom · Double-click to zoom in
      </p>
    </div>
  )
}
