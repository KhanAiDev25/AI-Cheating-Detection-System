import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';

interface GazeVisualizerProps {
  direction: 'center' | 'left' | 'right' | 'up' | 'down' | 'unknown';
}

const GazeVisualizer: React.FC<GazeVisualizerProps> = ({ direction }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove(); // Clear previous

    const width = 120;
    const height = 120;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = 50;

    // Draw Face Circle
    svg.append("circle")
      .attr("cx", centerX)
      .attr("cy", centerY)
      .attr("r", radius)
      .attr("fill", "#1e293b")
      .attr("stroke", "#475569")
      .attr("stroke-width", 2);

    // Calculate Pupil Position
    let pupilX = centerX;
    let pupilY = centerY;
    const offset = 25;

    switch (direction) {
      case 'left': pupilX -= offset; break;
      case 'right': pupilX += offset; break;
      case 'up': pupilY -= offset; break;
      case 'down': pupilY += offset; break;
      default: break;
    }

    // Draw Eyes (Static sockets)
    svg.append("circle").attr("cx", centerX - 20).attr("cy", centerY - 10).attr("r", 10).attr("fill", "#334155");
    svg.append("circle").attr("cx", centerX + 20).attr("cy", centerY - 10).attr("r", 10).attr("fill", "#334155");

    // Draw Pupils (Dynamic)
    // Left Pupil
    svg.append("circle")
      .attr("cx", (direction === 'left' ? centerX - 20 - 5 : direction === 'right' ? centerX - 20 + 5 : centerX - 20))
      .attr("cy", (direction === 'up' ? centerY - 10 - 5 : direction === 'down' ? centerY - 10 + 5 : centerY - 10))
      .attr("r", 4)
      .attr("fill", "#38bdf8")
      .transition()
      .duration(300);

    // Right Pupil
    svg.append("circle")
      .attr("cx", (direction === 'left' ? centerX + 20 - 5 : direction === 'right' ? centerX + 20 + 5 : centerX + 20))
      .attr("cy", (direction === 'up' ? centerY - 10 - 5 : direction === 'down' ? centerY - 10 + 5 : centerY - 10))
      .attr("r", 4)
      .attr("fill", "#38bdf8")
      .transition()
      .duration(300);

    // Label
    svg.append("text")
      .attr("x", centerX)
      .attr("y", height - 10)
      .attr("text-anchor", "middle")
      .attr("fill", "#94a3b8")
      .attr("font-size", "10px")
      .text(`GAZE: ${direction.toUpperCase()}`);

  }, [direction]);

  return (
    <div className="flex flex-col items-center justify-center p-4 bg-slate-800 rounded-lg border border-slate-700">
      <h3 className="text-slate-400 text-xs font-bold mb-2 uppercase tracking-wider">Gaze Tracking</h3>
      <svg ref={svgRef} width={120} height={120} />
    </div>
  );
};

export default GazeVisualizer;
