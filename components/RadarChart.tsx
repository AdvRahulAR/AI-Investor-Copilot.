import React, { useState } from 'react';

interface RadarChartProps {
  data: { label: string; value: number }[];
  size?: number;
}

// Define a state for the tooltip
interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  label: string;
  value: number;
}

const RadarChart: React.FC<RadarChartProps> = ({ data, size = 300 }) => {
    const [tooltip, setTooltip] = useState<TooltipState>({
        visible: false,
        x: 0,
        y: 0,
        label: '',
        value: 0,
    });

    const center = size / 2;
    const radius = size * 0.35;
    const numAxes = data.length;
    const angleSlice = (Math.PI * 2) / numAxes;

    // Find max value to normalize
    const maxValue = Math.max(...data.map(d => d.value), 25); // Set a reasonable max, e.g. 50 from config

    // Function to convert polar to cartesian coordinates
    const toCartesian = (angle: number, r: number) => ({
        x: center + r * Math.cos(angle - Math.PI / 2),
        y: center + r * Math.sin(angle - Math.PI / 2),
    });

    // Generate axis lines and labels
    const axes = data.map((d, i) => {
        const angle = i * angleSlice;
        const endPoint = toCartesian(angle, radius);
        const labelPoint = toCartesian(angle, radius * 1.2);
        return {
            line: { x1: center, y1: center, x2: endPoint.x, y2: endPoint.y },
            label: { x: labelPoint.x, y: labelPoint.y, text: d.label },
        };
    });
    
    // Generate concentric grid lines
    const gridLevels = 4;
    const gridLines = Array.from({ length: gridLevels }, (_, i) => {
        const r = radius * ((i + 1) / gridLevels);
        const points = data.map((__, j) => {
            const angle = j * angleSlice;
            const p = toCartesian(angle, r);
            return `${p.x},${p.y}`;
        }).join(' ');
        return points;
    });

    // Generate data polygon points
    const dataPoints = data.map((d, i) => {
        const angle = i * angleSlice;
        const r = (d.value / maxValue) * radius;
        const point = toCartesian(angle, r);
        return `${point.x},${point.y}`;
    }).join(' ');
    
    // Create detailed points for hover targets and tooltip positioning
    const interactivePoints = data.map((d, i) => {
        const angle = i * angleSlice;
        const r = (d.value / maxValue) * radius;
        return {
            ...toCartesian(angle, r),
            label: d.label,
            value: d.value
        };
    });

    const handleMouseEnter = (point: { x: number; y: number; label: string; value: number; }) => {
        setTooltip({
            visible: true,
            x: point.x,
            y: point.y,
            label: point.label,
            value: point.value,
        });
    };

    const handleMouseLeave = () => {
        setTooltip(prev => ({ ...prev, visible: false }));
    };
    
    const tooltipText = `${tooltip.label}: ${tooltip.value}%`;
    const tooltipWidth = tooltipText.length * 6 + 16; // Estimate width
    const tooltipHeight = 24;

    return (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <g>
                {/* Grid Polygons */}
                {gridLines.map((points, i) => (
                    <polygon key={`grid-${i}`} points={points} fill="none" stroke="#4a5568" strokeWidth="1" />
                ))}
                
                {/* Axes Lines */}
                {axes.map((axis, i) => (
                    <line key={`axis-line-${i}`} {...axis.line} stroke="#4a5568" strokeWidth="1" />
                ))}
                
                {/* Data Polygon */}
                <polygon points={dataPoints} fill="rgba(6, 182, 212, 0.4)" stroke="#06b6d4" strokeWidth="2" />
                
                 {/* Data Points */}
                 {interactivePoints.map((point, i) => (
                    <circle key={`point-${i}`} cx={point.x} cy={point.y} r="3" fill="#06b6d4" />
                ))}

                {/* Labels */}
                {axes.map((axis, i) => (
                    <text
                        key={`label-${i}`}
                        x={axis.label.x}
                        y={axis.label.y}
                        dy="0.3em"
                        textAnchor={axis.label.x > center ? "start" : axis.label.x < center ? "end" : "middle"}
                        className="text-xs fill-current text-gray-400 capitalize"
                    >
                        {axis.label.text}
                    </text>
                ))}

                {/* Hover Targets */}
                {interactivePoints.map((point, i) => (
                    <circle
                        key={`hover-${i}`}
                        cx={point.x}
                        cy={point.y}
                        r="8" // Larger radius for easier hovering
                        fill="transparent"
                        onMouseEnter={() => handleMouseEnter(point)}
                        onMouseLeave={handleMouseLeave}
                        className="cursor-pointer"
                    />
                ))}

                {/* Tooltip */}
                {tooltip.visible && (
                    <g transform={`translate(${tooltip.x + 10}, ${tooltip.y - 15})`}>
                        <rect
                            x="0"
                            y="0"
                            width={tooltipWidth}
                            height={tooltipHeight}
                            rx="4"
                            ry="4"
                            fill="#1f2937" // gray-800
                            stroke="#374151" // gray-700
                        />
                        <text
                            x={tooltipWidth / 2}
                            y={tooltipHeight / 2}
                            dy="0.35em"
                            textAnchor="middle"
                            className="text-xs fill-current text-gray-200 capitalize"
                        >
                            {tooltipText}
                        </text>
                    </g>
                )}
            </g>
        </svg>
    );
};

export default RadarChart;