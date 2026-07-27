import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import ZoomOutRoundedIcon from "@mui/icons-material/ZoomOutRounded";
import {
  Box,
  Chip,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { DepartmentEditTarget } from "./DepartmentEditDialog";

export type DepartmentTreeNode = {
  row: DepartmentEditTarget;
  children: DepartmentTreeNode[];
};

export type HierarchyPresentation = {
  title: string;
  helperText: string;
  overviewLabel: string;
  itemSingular: string;
  itemPlural: string;
  sidebarDescription: string;
  emptyMessage: string;
  fallbackName: string;
  fallbackSecondaryName: string;
  actionTooltip: string;
  secondaryDirection: "ltr" | "rtl";
  typeLabels: Record<string, string>;
};

type HierarchyPresentationOverrides = Partial<
  Omit<HierarchyPresentation, "typeLabels">
> & {
  typeLabels?: Record<string, string>;
};

const defaultHierarchyPresentation: HierarchyPresentation = {
  title: "Department Hierarchy",
  helperText: "Double-click a card to edit its department",
  overviewLabel: "Organization Overview",
  itemSingular: "Department",
  itemPlural: "departments",
  sidebarDescription:
    "Use the list to switch between the overview and detailed department pages.",
  emptyMessage: "No hierarchy data available",
  fallbackName: "Unnamed Department",
  fallbackSecondaryName: "بدون اسم",
  actionTooltip: "Edit department",
  secondaryDirection: "rtl",
  typeLabels: {},
};

const HierarchyPresentationContext = createContext(
  defaultHierarchyPresentation,
);
type DepartmentHierarchyChartProps = {
  nodes: DepartmentTreeNode[];
  onEdit: (department: DepartmentEditTarget) => void;
  presentation?: HierarchyPresentationOverrides;
};

type HierarchyColor = {
  background: string;
  border: string;
  text: string;
};

type HierarchyPage = {
  id: string;
  label: string;
  nodes: DepartmentTreeNode[];
  rootLevel: number;
  allowedDepartmentTypes: string[];
};

type LayoutMode = "horizontal" | "vertical";

const SIDEBAR_EXPANDED_WIDTH = 248;
const SIDEBAR_COLLAPSED_WIDTH = 64;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 1.8;
const ZOOM_STEP = 0.1;

const overviewDepartmentTypes = [
  "Manager",
  "Member",
  "Top management",
];

const detailDepartmentTypes = [
  "Manager",
  "Division",
  "Coordinator",
  "Section",
  "Unit",
];

const departmentTypeColors: Record<string, HierarchyColor> = {
  "Top management": {
    background: "#f3a12e",
    border: "#a75b08",
    text: "#1f2937",
  },
  Manager: {
    background: "#2479c9",
    border: "#15528a",
    text: "#ffffff",
  },
  Member: {
    background: "#6670a5",
    border: "#424a75",
    text: "#ffffff",
  },
  Division: {
    background: "#5f9877",
    border: "#3c674e",
    text: "#ffffff",
  },
  Coordinator: {
    background: "#8b71a7",
    border: "#614d78",
    text: "#ffffff",
  },
  Section: {
    background: "#cbb25f",
    border: "#887638",
    text: "#292719",
  },
  Unit: {
    background: "#70a4cf",
    border: "#456f92",
    text: "#10283c",
  },
};

const getHierarchyColor = (
  departmentType: string | undefined,
): HierarchyColor => {
  if (departmentType && departmentTypeColors[departmentType]) {
    return departmentTypeColors[departmentType];
  }

  return {
    background: "#aec4d7",
    border: "#58758d",
    text: "#17354c",
  };
};

const trimTreeToMaxLevel = (
  nodes: DepartmentTreeNode[],
  maxLevel: number,
  currentLevel = 0,
): DepartmentTreeNode[] => {
  return nodes.map((node) => ({
    row: node.row,
    children:
      currentLevel < maxLevel
        ? trimTreeToMaxLevel(node.children, maxLevel, currentLevel + 1)
        : [],
  }));
};

const collectNodesAtLevel = (
  nodes: DepartmentTreeNode[],
  targetLevel: number,
  currentLevel = 0,
): DepartmentTreeNode[] => {
  if (currentLevel === targetLevel) {
    return nodes;
  }

  return nodes.flatMap((node) =>
    collectNodesAtLevel(node.children, targetLevel, currentLevel + 1),
  );
};

const filterTreeByDepartmentTypes = (
  nodes: DepartmentTreeNode[],
  allowedTypes: string[],
  options?: {
    excludeTypes?: string[];
  },
): DepartmentTreeNode[] => {
  const allowedSet = new Set(allowedTypes);
  const excludedSet = new Set(options?.excludeTypes ?? []);

  return nodes.reduce<DepartmentTreeNode[]>((result, node) => {
    const filteredChildren = filterTreeByDepartmentTypes(
      node.children,
      allowedTypes,
      options,
    );

    const nodeType = node.row.departmentType ?? "";
    const nodeAllowed =
      allowedSet.has(nodeType) && !excludedSet.has(nodeType);

    if (nodeAllowed || filteredChildren.length > 0) {
      result.push({
        row: node.row,
        children: filteredChildren,
      });
    }

    return result;
  }, []);
};

const countTreeNodes = (nodes: DepartmentTreeNode[]): number => {
  return nodes.reduce(
    (total, node) => total + 1 + countTreeNodes(node.children),
    0,
  );
};


type A3Orientation = "landscape";

type AdaptiveLayoutStrategy = {
  orientation: A3Orientation;
  horizontalLeafLimit: number;
  horizontalBranchLimit: number;
  label: string;
};

type AdaptiveLayoutPlan = AdaptiveLayoutStrategy & {
  pageWidth: number;
  pageHeight: number;
  contentScale: number;
  estimatedWidth: number;
  estimatedHeight: number;
  totalNodes: number;
  maxDepth: number;
  maxNodesAtLevel: number;
};

type EstimatedTreeSize = {
  width: number;
  height: number;
};

const A3_PAGE_SIZE: Record<
  A3Orientation,
  { width: number; height: number }
> = {
  // A3 landscape: 420 × 297 mm at approximately 96 CSS pixels per inch.
  landscape: { width: 1587, height: 1123 },
};

const ADAPTIVE_HORIZONTAL_GAP = 18;
const ADAPTIVE_VERTICAL_GAP = 12;
const ADAPTIVE_CONNECTOR_SIZE = 24;

const CONNECTOR_COLOR = "#91a4b7";
const CONNECTOR_WIDTH = "1.25px";
const CONNECTOR_DOT_SIZE = 5;

const getAdaptiveCardSize = (
  depth: number,
): { width: number; height: number } => {
  if (depth === 0) {
    return { width: 188, height: 62 };
  }

  if (depth === 1) {
    return { width: 158, height: 58 };
  }

  return { width: 142, height: 54 };
};

const getAdaptiveChildrenLayoutMode = (
  children: DepartmentTreeNode[],
  strategy: AdaptiveLayoutStrategy,
): LayoutMode => {
  if (children.length <= 1) {
    return "horizontal";
  }

  // Detail pages always present sibling divisions in one horizontal row.
  // The A3 fit calculation uses this same function, so the page scale remains accurate.
  const allChildrenAreDivisions = children.every(
    (child) => child.row.departmentType === "Division",
  );

  if (allChildrenAreDivisions) {
    return "horizontal";
  }

  const allChildrenAreLeaves = children.every(
    (child) => child.children.length === 0,
  );

  const horizontalLimit = allChildrenAreLeaves
    ? strategy.horizontalLeafLimit
    : strategy.horizontalBranchLimit;

  return children.length <= horizontalLimit ? "horizontal" : "vertical";
};

const getAdaptiveForestLayoutMode = (
  nodes: DepartmentTreeNode[],
  strategy: AdaptiveLayoutStrategy,
): LayoutMode => {
  if (nodes.length <= 1) {
    return "horizontal";
  }

  return nodes.length <= strategy.horizontalBranchLimit
    ? "horizontal"
    : "vertical";
};

const estimateAdaptiveNodeSize = (
  node: DepartmentTreeNode,
  depth: number,
  strategy: AdaptiveLayoutStrategy,
): EstimatedTreeSize => {
  const card = getAdaptiveCardSize(depth);

  if (node.children.length === 0) {
    return card;
  }

  const childSizes = node.children.map((child) =>
    estimateAdaptiveNodeSize(child, depth + 1, strategy),
  );

  const childrenLayout = getAdaptiveChildrenLayoutMode(
    node.children,
    strategy,
  );

  if (childrenLayout === "horizontal") {
    const childrenWidth =
      childSizes.reduce((total, child) => total + child.width, 0) +
      ADAPTIVE_HORIZONTAL_GAP * Math.max(0, childSizes.length - 1);

    const childrenHeight = Math.max(...childSizes.map((child) => child.height));

    return {
      width: Math.max(card.width, childrenWidth),
      height: card.height + ADAPTIVE_CONNECTOR_SIZE + childrenHeight,
    };
  }

  const childrenWidth = Math.max(...childSizes.map((child) => child.width));
  const childrenHeight =
    childSizes.reduce((total, child) => total + child.height, 0) +
    ADAPTIVE_VERTICAL_GAP * Math.max(0, childSizes.length - 1);

  return {
    width: Math.max(card.width, childrenWidth + 34),
    height: card.height + ADAPTIVE_VERTICAL_GAP + childrenHeight,
  };
};

const estimateAdaptiveForestSize = (
  nodes: DepartmentTreeNode[],
  strategy: AdaptiveLayoutStrategy,
): EstimatedTreeSize => {
  if (nodes.length === 0) {
    return { width: 0, height: 0 };
  }

  const nodeSizes = nodes.map((node) =>
    estimateAdaptiveNodeSize(node, 0, strategy),
  );

  const forestLayout = getAdaptiveForestLayoutMode(nodes, strategy);

  if (forestLayout === "horizontal") {
    return {
      width:
        nodeSizes.reduce((total, node) => total + node.width, 0) +
        ADAPTIVE_HORIZONTAL_GAP * Math.max(0, nodeSizes.length - 1),
      height: Math.max(...nodeSizes.map((node) => node.height)),
    };
  }

  return {
    width: Math.max(...nodeSizes.map((node) => node.width)),
    height:
      nodeSizes.reduce((total, node) => total + node.height, 0) +
      ADAPTIVE_VERTICAL_GAP * Math.max(0, nodeSizes.length - 1),
  };
};

const getTreeMetrics = (
  nodes: DepartmentTreeNode[],
): {
  totalNodes: number;
  maxDepth: number;
  maxNodesAtLevel: number;
} => {
  const levelCounts: number[] = [];
  let totalNodes = 0;
  let maxDepth = 0;

  const visit = (items: DepartmentTreeNode[], depth: number) => {
    if (items.length === 0) {
      return;
    }

    levelCounts[depth] = (levelCounts[depth] ?? 0) + items.length;
    totalNodes += items.length;
    maxDepth = Math.max(maxDepth, depth);

    items.forEach((item) => visit(item.children, depth + 1));
  };

  visit(nodes, 0);

  return {
    totalNodes,
    maxDepth,
    maxNodesAtLevel: Math.max(0, ...levelCounts),
  };
};

const createAdaptiveLayoutPlan = (
  nodes: DepartmentTreeNode[],
): AdaptiveLayoutPlan => {
  const metrics = getTreeMetrics(nodes);

  // Every detail page uses A3 landscape. The alternatives below only decide
  // whether each level is better presented horizontally or vertically.
  const strategies: AdaptiveLayoutStrategy[] = [
    {
      orientation: "landscape",
      horizontalLeafLimit: 10,
      horizontalBranchLimit: 5,
      label: "A3 wide",
    },
    {
      orientation: "landscape",
      horizontalLeafLimit: 8,
      horizontalBranchLimit: 4,
      label: "A3 balanced",
    },
    {
      orientation: "landscape",
      horizontalLeafLimit: 6,
      horizontalBranchLimit: 3,
      label: "A3 compact",
    },
    {
      orientation: "landscape",
      horizontalLeafLimit: 4,
      horizontalBranchLimit: 2,
      label: "A3 vertical compact",
    },
  ];

  const breadthRatio =
    metrics.maxNodesAtLevel / Math.max(1, metrics.maxDepth + 1);

  const rankedPlans = strategies.map((strategy) => {
    const page = A3_PAGE_SIZE.landscape;
    const estimate = estimateAdaptiveForestSize(nodes, strategy);
    const availableWidth = page.width - 104;
    const availableHeight = page.height - 166;
    const naturalScale = Math.min(
      availableWidth / Math.max(1, estimate.width),
      availableHeight / Math.max(1, estimate.height),
      1,
    );

    const favorsWideLayout = breadthRatio >= 1.45;
    const layoutBonus = favorsWideLayout
      ? strategy.horizontalBranchLimit >= 4
        ? 0.035
        : 0
      : strategy.horizontalBranchLimit <= 3
        ? 0.03
        : 0;

    const readabilityBonus = naturalScale >= 0.78 ? 0.04 : 0;

    return {
      ...strategy,
      pageWidth: page.width,
      pageHeight: page.height,
      estimatedWidth: estimate.width,
      estimatedHeight: estimate.height,
      naturalScale,
      score: naturalScale + layoutBonus + readabilityBonus,
    };
  });

  const best = rankedPlans.sort((a, b) => b.score - a.score)[0];

  return {
    orientation: best.orientation,
    horizontalLeafLimit: best.horizontalLeafLimit,
    horizontalBranchLimit: best.horizontalBranchLimit,
    label: best.label,
    pageWidth: best.pageWidth,
    pageHeight: best.pageHeight,
    contentScale: Math.max(
      0.52,
      Math.min(1, Number(best.naturalScale.toFixed(2))),
    ),
    estimatedWidth: best.estimatedWidth,
    estimatedHeight: best.estimatedHeight,
    totalNodes: metrics.totalNodes,
    maxDepth: metrics.maxDepth,
    maxNodesAtLevel: metrics.maxNodesAtLevel,
  };
};

export function DepartmentHierarchyChart({
  nodes,
  onEdit,
  presentation,
}: DepartmentHierarchyChartProps) {
  const [zoom, setZoom] = useState(1);
  const [activePageId, setActivePageId] = useState("overview");
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const hierarchyPresentation = useMemo<HierarchyPresentation>(
    () => ({
      ...defaultHierarchyPresentation,
      ...presentation,
      typeLabels: {
        ...defaultHierarchyPresentation.typeLabels,
        ...presentation?.typeLabels,
      },
    }),
    [presentation],
  );
  const zoomIn = () => {
    setZoom((current) =>
      Math.min(Number((current + ZOOM_STEP).toFixed(1)), MAX_ZOOM),
    );
  };

  const zoomOut = () => {
    setZoom((current) =>
      Math.max(Number((current - ZOOM_STEP).toFixed(1)), MIN_ZOOM),
    );
  };

  const resetZoom = () => {
    setZoom(1);
  };

  const pages = useMemo<HierarchyPage[]>(() => {
    const overviewNodes = filterTreeByDepartmentTypes(
      trimTreeToMaxLevel(nodes, 2),
      overviewDepartmentTypes,
    );

    const level2Nodes = collectNodesAtLevel(nodes, 2);

    const detailPages = level2Nodes.map((node) => ({
      id: `level2-${node.row.id}`,
      label:
        node.row.departmentNameEnglish?.trim() ||
        node.row.departmentNameArabic?.trim() ||
        `${hierarchyPresentation.itemSingular} ${node.row.id}`,
      nodes: filterTreeByDepartmentTypes([node], detailDepartmentTypes),
      rootLevel: 2,
      allowedDepartmentTypes: detailDepartmentTypes,
    }));

    return [
      {
        id: "overview",
        label: hierarchyPresentation.overviewLabel,
        nodes: overviewNodes,
        rootLevel: 0,
        allowedDepartmentTypes: overviewDepartmentTypes,
      },
      ...detailPages,
    ];
  }, [hierarchyPresentation.itemSingular, hierarchyPresentation.overviewLabel, nodes]);

  useEffect(() => {
    const activePageStillExists = pages.some(
      (page) => page.id === activePageId,
    );

    if (!activePageStillExists) {
      setActivePageId("overview");
    }
  }, [activePageId, pages]);

  const activePage =
    pages.find((page) => page.id === activePageId) ?? pages[0];

  const activeNodeCount = useMemo(
    () => countTreeNodes(activePage?.nodes ?? []),
    [activePage],
  );

  const sidebarWidth = sidebarExpanded
    ? SIDEBAR_EXPANDED_WIDTH
    : SIDEBAR_COLLAPSED_WIDTH;

  return (
    <HierarchyPresentationContext.Provider value={hierarchyPresentation}>
      <Paper
        elevation={0}
        sx={{
          height: "calc(100vh - 180px)",
        minHeight: 620,
        border: "1px solid #cbd8e5",
        borderRadius: 3,
        bgcolor: "#ffffff",
        boxShadow: "0 14px 42px rgba(29, 53, 78, 0.10)",
        overflow: "hidden",
      }}
    >
      <Stack
        direction={{ xs: "column", md: "row" }}
        alignItems={{ xs: "stretch", md: "center" }}
        justifyContent="space-between"
        gap={1.25}
        sx={{
          minHeight: 68,
          px: { xs: 1.5, sm: 2 },
          py: 1.15,
          borderBottom: "1px solid #dbe5ef",
          background:
            "linear-gradient(135deg, #ffffff 0%, #f5f9fd 55%, #edf5fc 100%)",
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.15}>
          <Box
            sx={{
              width: 38,
              height: 38,
              display: "grid",
              placeItems: "center",
              borderRadius: 2,
              color: "#ffffff",
              bgcolor: "#1769aa",
              boxShadow: "0 7px 18px rgba(23, 105, 170, 0.25)",
            }}
          >
            <AccountTreeRoundedIcon fontSize="small" />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                color: "#17324d",
                fontSize: { xs: 15, sm: 17 },
                lineHeight: 1.2,
                fontWeight: 900,
                letterSpacing: "-0.01em",
              }}
            >
              {hierarchyPresentation.title}
            </Typography>

            <Typography
              variant="caption"
              sx={{ color: "#6b7f93", fontWeight: 500 }}
            >
              {hierarchyPresentation.helperText}
            </Typography>
          </Box>
        </Stack>

        <Stack
          direction="row"
          alignItems="center"
          justifyContent={{ xs: "space-between", md: "flex-end" }}
          spacing={0.55}
          sx={{ flexWrap: "wrap", rowGap: 0.7 }}
        >
          <Chip
            size="small"
            label={activePage?.label ?? "No page"}
            sx={{
              maxWidth: 220,
              height: 27,
              color: "#24435f",
              bgcolor: "#edf4fa",
              border: "1px solid #d5e2ee",
              fontWeight: 700,
              "& .MuiChip-label": {
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              },
            }}
          />

          <Chip
            size="small"
            variant="outlined"
            label={`${activeNodeCount} ${hierarchyPresentation.itemPlural}`}
            sx={{
              height: 27,
              borderColor: "#d3dfeb",
              color: "#526a80",
              fontWeight: 700,
            }}
          />

          <Chip
            size="small"
            label={`${Math.round(zoom * 100)}%`}
            sx={{
              minWidth: 58,
              height: 27,
              color: "#ffffff",
              bgcolor: "#284c6d",
              fontWeight: 800,
            }}
          />

          <Tooltip title="Zoom out">
            <span>
              <IconButton
                size="small"
                onClick={zoomOut}
                disabled={zoom <= MIN_ZOOM}
                sx={toolbarButtonSx}
              >
                <ZoomOutRoundedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title="Reset zoom">
            <IconButton
              size="small"
              onClick={resetZoom}
              sx={toolbarButtonSx}
            >
              <RestartAltRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title="Zoom in">
            <span>
              <IconButton
                size="small"
                onClick={zoomIn}
                disabled={zoom >= MAX_ZOOM}
                sx={toolbarButtonSx}
              >
                <ZoomInRoundedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Stack>

      <Box
        sx={{
          height: "calc(100% - 68px)",
          minHeight: 0,
          display: "flex",
          overflow: "hidden",
          bgcolor: "#eef3f8",
        }}
      >
        <Box
          component="aside"
          sx={{
            width: sidebarWidth,
            minWidth: sidebarWidth,
            height: "100%",
            display: "flex",
            flexDirection: "column",
            borderRight: "1px solid #d4e0eb",
            bgcolor: "#f8fbfe",
            transition: "width 180ms ease, min-width 180ms ease",
            overflow: "hidden",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent={sidebarExpanded ? "space-between" : "center"}
            sx={{
              height: 52,
              minHeight: 52,
              px: sidebarExpanded ? 1.25 : 0.75,
            }}
          >
            {sidebarExpanded ? (
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    color: "#263f57",
                    fontSize: 11,
                    lineHeight: 1.1,
                    fontWeight: 900,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                  }}
                >
                  Hierarchy views
                </Typography>

                <Typography
                  variant="caption"
                  sx={{ color: "#8192a3", fontSize: 10 }}
                >
                  {pages.length} available pages
                </Typography>
              </Box>
            ) : null}

            <Tooltip
              title={sidebarExpanded ? "Collapse list" : "Expand list"}
              placement="right"
            >
              <IconButton
                size="small"
                onClick={() => setSidebarExpanded((current) => !current)}
                aria-label={
                  sidebarExpanded
                    ? "Collapse hierarchy list"
                    : "Expand hierarchy list"
                }
                sx={{
                  width: 31,
                  height: 31,
                  color: "#385670",
                  bgcolor: "#eaf1f7",
                  border: "1px solid #d8e3ed",
                  "&:hover": {
                    bgcolor: "#dfeaf4",
                  },
                }}
              >
                {sidebarExpanded ? (
                  <ChevronLeftRoundedIcon fontSize="small" />
                ) : (
                  <ChevronRightRoundedIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>
          </Stack>

          <Divider />

          <List
            disablePadding
            sx={{
              flex: 1,
              minHeight: 0,
              overflowY: "auto",
              overflowX: "hidden",
              p: 0.75,
              "&::-webkit-scrollbar": {
                width: 7,
              },
              "&::-webkit-scrollbar-thumb": {
                bgcolor: "#c4d2df",
                borderRadius: 10,
              },
            }}
          >
            {pages.map((page, index) => {
              const selected = page.id === activePage?.id;
              const itemCount = countTreeNodes(page.nodes);

              return (
                <Tooltip
                  key={page.id}
                  title={sidebarExpanded ? "" : page.label}
                  placement="right"
                  arrow
                >
                  <ListItemButton
                    selected={selected}
                    onClick={() => setActivePageId(page.id)}
                    sx={{
                      minHeight: 42,
                      mb: 0.55,
                      px: sidebarExpanded ? 1 : 0.65,
                      borderRadius: 1.6,
                      justifyContent: sidebarExpanded ? "flex-start" : "center",
                      border: selected
                        ? "1px solid #b8d2e7"
                        : "1px solid transparent",
                      color: selected ? "#174e7c" : "#526b81",
                      bgcolor: selected ? "#e5f1fb" : "transparent",
                      transition: "background-color 140ms ease",
                      "&.Mui-selected": {
                        bgcolor: "#e5f1fb",
                      },
                      "&.Mui-selected:hover": {
                        bgcolor: "#dcecf9",
                      },
                      "&:hover": {
                        bgcolor: selected ? "#dcecf9" : "#edf3f8",
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: sidebarExpanded ? 34 : 0,
                        justifyContent: "center",
                        color: "inherit",
                      }}
                    >
                      <Box
                        sx={{
                          width: 26,
                          height: 26,
                          display: "grid",
                          placeItems: "center",
                          borderRadius: 1.2,
                          color: selected ? "#ffffff" : "#557087",
                          bgcolor: selected ? "#1f70ad" : "#e5edf4",
                          fontSize: 10,
                          fontWeight: 900,
                          boxShadow: selected
                            ? "0 4px 10px rgba(31, 112, 173, 0.23)"
                            : "none",
                        }}
                      >
                        {index === 0 ? (
                          <AccountTreeRoundedIcon sx={{ fontSize: 15 }} />
                        ) : (
                          index
                        )}
                      </Box>
                    </ListItemIcon>

                    {sidebarExpanded ? (
                      <ListItemText
                        primary={page.label}
                        secondary={`${itemCount} ${hierarchyPresentation.itemPlural}`}
                        primaryTypographyProps={{
                          noWrap: true,
                          sx: {
                            color: "inherit",
                            fontSize: 11.5,
                            fontWeight: selected ? 850 : 700,
                          },
                        }}
                        secondaryTypographyProps={{
                          noWrap: true,
                          sx: {
                            color: selected ? "#5c7a93" : "#8a9aaa",
                            fontSize: 9.5,
                          },
                        }}
                      />
                    ) : null}
                  </ListItemButton>
                </Tooltip>
              );
            })}
          </List>

          {sidebarExpanded ? (
            <Box
              sx={{
                px: 1.5,
                py: 1.15,
                borderTop: "1px solid #dce6ef",
                bgcolor: "#f2f7fb",
              }}
            >
              <Typography
                variant="caption"
                sx={{ color: "#71869a", fontSize: 9.5, lineHeight: 1.35 }}
              >
                {hierarchyPresentation.sidebarDescription}
              </Typography>
            </Box>
          ) : null}
        </Box>

        <Box
          component="main"
          sx={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            position: "relative",
            overflow: "auto",
            backgroundColor: "#f3f6fa",
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(79, 104, 128, 0.13) 1px, transparent 0), linear-gradient(180deg, rgba(255,255,255,0.72), rgba(241,246,251,0.78))",
            backgroundSize: "22px 22px, 100% 100%",
            "&::-webkit-scrollbar": {
              width: 10,
              height: 10,
            },
            "&::-webkit-scrollbar-track": {
              bgcolor: "#e8eef4",
            },
            "&::-webkit-scrollbar-thumb": {
              bgcolor: "#b7c7d6",
              borderRadius: 10,
              border: "2px solid #e8eef4",
            },
          }}
        >
          {activePage && activePage.nodes.length > 0 ? (
            activePage.id === "overview" ? (
              <Box
                sx={{
                  width: "max-content",
                  minWidth: "100%",
                  minHeight: "100%",
                  px: { xs: 3, sm: 4 },
                  py: { xs: 3, sm: 4 },
                }}
              >
                <Box
                  sx={{
                    width: "max-content",
                    minWidth: "100%",
                    transform: `scale(${zoom})`,
                    transformOrigin: "top center",
                    transition: "transform 150ms ease",
                  }}
                >
                  <Box component="ul" sx={rootListSx}>
                    {activePage.nodes.map((node) => (
                      <HierarchyBranch
                        key={node.row.id}
                        node={node}
                        level={activePage.rootLevel}
                        siblingCount={activePage.nodes.length}
                        onEdit={onEdit}
                      />
                    ))}
                  </Box>
                </Box>
              </Box>
            ) : (
              <AdaptiveA3LandscapeHierarchyPage
                page={activePage}
                zoom={zoom}
                onEdit={onEdit}
              />
            )
          ) : (
            <Box
              sx={{
                height: "100%",
                minHeight: 360,
                display: "grid",
                placeItems: "center",
                p: 3,
              }}
            >
              <Stack alignItems="center" spacing={1}>
                <AccountTreeRoundedIcon
                  sx={{ fontSize: 44, color: "#9fb0c0" }}
                />
                <Typography sx={{ color: "#60778c", fontWeight: 800 }}>
                  {hierarchyPresentation.emptyMessage}
                </Typography>
              </Stack>
            </Box>
          )}
        </Box>
      </Box>
      </Paper>
    </HierarchyPresentationContext.Provider>
  );
}


type AdaptiveA3LandscapeHierarchyPageProps = {
  page: HierarchyPage;
  zoom: number;
  onEdit: (department: DepartmentEditTarget) => void;
};

function AdaptiveA3LandscapeHierarchyPage({
  page,
  zoom,
  onEdit,
}: AdaptiveA3LandscapeHierarchyPageProps) {
  const plan = useMemo(
    () => createAdaptiveLayoutPlan(page.nodes),
    [page.nodes],
  );

  const rootLayoutMode = getAdaptiveForestLayoutMode(page.nodes, plan);
  const hierarchyPresentation = useContext(HierarchyPresentationContext);

  return (
    <Box
      sx={{
        width: "max-content",
        minWidth: "100%",
        minHeight: "100%",
        px: { xs: 2, sm: 3 },
        py: { xs: 2, sm: 3 },
      }}
    >
      <Box
        sx={{
          width: "max-content",
          minWidth: "100%",
          display: "flex",
          justifyContent: "center",
          transform: `scale(${zoom})`,
          transformOrigin: "top center",
          transition: "transform 150ms ease",
        }}
      >
        <Paper
          elevation={0}
          sx={{
            position: "relative",
            width: plan.pageWidth,
            height: plan.pageHeight,
            flex: "0 0 auto",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            borderRadius: 1.2,
            border: "1px solid #c8d4df",
            bgcolor: "#ffffff",
            boxShadow: "0 18px 46px rgba(31, 50, 68, 0.18)",
            backgroundImage:
              "linear-gradient(180deg, rgba(249,252,255,0.96), rgba(255,255,255,1))",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            spacing={2}
            sx={{
              minHeight: 68,
              px: 3.25,
              py: 1.35,
              borderBottom: "1px solid #dbe4ec",
              background:
                "linear-gradient(135deg, #f8fbfe 0%, #eef5fb 100%)",
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1.1}>
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 1.6,
                  color: "#ffffff",
                  bgcolor: "#1769aa",
                  boxShadow: "0 6px 14px rgba(23,105,170,0.22)",
                }}
              >
                <AccountTreeRoundedIcon sx={{ fontSize: 19 }} />
              </Box>

              <Box>
                <Typography
                  sx={{
                    color: "#18354f",
                    fontSize: 16,
                    lineHeight: 1.15,
                    fontWeight: 900,
                  }}
                >
                  {page.label}
                </Typography>

                <Typography
                  variant="caption"
                  sx={{ color: "#718498", fontSize: 10.5 }}
                >
                  Organizational structure · A3 Landscape
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" alignItems="center" spacing={0.65}>
              <Chip
                size="small"
                label={`${plan.totalNodes} ${hierarchyPresentation.itemPlural}`}
                sx={a3HeaderChipSx}
              />

              <Chip
                size="small"
                label={`${plan.maxDepth + 1} levels`}
                sx={a3HeaderChipSx}
              />

              <Chip
                size="small"
                label={`${Math.round(plan.contentScale * 100)}% fit`}
                sx={{
                  ...a3HeaderChipSx,
                  color: "#ffffff",
                  bgcolor: "#284c6d",
                  borderColor: "#284c6d",
                }}
              />
            </Stack>
          </Stack>

          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              position: "relative",
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "center",
              px: 4,
              pt: 3,
              pb: 2.2,
              overflow: "hidden",
              backgroundColor: "#fbfdff",
              backgroundImage:
                "radial-gradient(circle at 1px 1px, rgba(90,111,132,0.10) 1px, transparent 0)",
              backgroundSize: "20px 20px",
            }}
          >
            <Box
              sx={{
                width: "max-content",
                minWidth: "100%",
                display: "flex",
                justifyContent: "center",
                zoom: plan.contentScale,
              }}
            >
              <Box
                component="ul"
                sx={
                  rootLayoutMode === "horizontal"
                    ? adaptiveRootHorizontalListSx
                    : adaptiveRootVerticalListSx
                }
              >
                {page.nodes.map((node) => (
                  <AdaptiveHierarchyBranch
                    key={node.row.id}
                    node={node}
                    actualLevel={page.rootLevel}
                    visualDepth={0}
                    layoutMode={rootLayoutMode}
                    plan={plan}
                    onEdit={onEdit}
                  />
                ))}
              </Box>
            </Box>
          </Box>

          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{
              minHeight: 28,
              px: 3,
              borderTop: "1px solid #e2e8ee",
              bgcolor: "#f7fafc",
            }}
          >
            <Typography
              variant="caption"
              sx={{ color: "#8292a2", fontSize: 9.5 }}
            >
              Layout: {plan.label}
            </Typography>

            <Typography
              variant="caption"
              sx={{ color: "#8292a2", fontSize: 9.5 }}
            >
              A3 Landscape · 420 × 297 mm · {plan.pageWidth} × {plan.pageHeight}px
            </Typography>
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}

type AdaptiveHierarchyBranchProps = {
  node: DepartmentTreeNode;
  actualLevel: number;
  visualDepth: number;
  layoutMode: LayoutMode;
  plan: AdaptiveLayoutPlan;
  onEdit: (department: DepartmentEditTarget) => void;
};

function AdaptiveHierarchyBranch({
  node,
  actualLevel,
  visualDepth,
  layoutMode,
  plan,
  onEdit,
}: AdaptiveHierarchyBranchProps) {
  const childrenLayoutMode = getAdaptiveChildrenLayoutMode(
    node.children,
    plan,
  );

  return (
    <Box
      component="li"
      sx={
        layoutMode === "horizontal"
          ? adaptiveTreeItemSx
          : adaptiveVerticalTreeItemSx
      }
    >
      <DepartmentNodeCard
        department={node.row}
        level={actualLevel}
        visualLevel={visualDepth}
        compact
        layoutMode={layoutMode}
        onEdit={onEdit}
      />

      {node.children.length > 0 ? (
        <Box
          component="ul"
          sx={
            childrenLayoutMode === "horizontal"
              ? adaptiveChildrenHorizontalListSx
              : adaptiveChildrenVerticalListSx
          }
        >
          {node.children.map((child) => (
            <AdaptiveHierarchyBranch
              key={child.row.id}
              node={child}
              actualLevel={actualLevel + 1}
              visualDepth={visualDepth + 1}
              layoutMode={childrenLayoutMode}
              plan={plan}
              onEdit={onEdit}
            />
          ))}
        </Box>
      ) : null}
    </Box>
  );
}

type HierarchyBranchProps = {
  node: DepartmentTreeNode;
  level: number;
  siblingCount: number;
  forceVertical?: boolean;
  onEdit: (department: DepartmentEditTarget) => void;
};

const getLevelLayoutMode = (
  level: number,
  siblingCount: number,
): LayoutMode => {
  if (level <= 1) {
    return "horizontal";
  }

  return siblingCount > 2 ? "vertical" : "horizontal";
};

function HierarchyBranch({
  node,
  level,
  siblingCount,
  forceVertical = false,
  onEdit,
}: HierarchyBranchProps) {
  const levelLayoutMode: LayoutMode = forceVertical
    ? "vertical"
    : getLevelLayoutMode(level, siblingCount);

  const isTopManagement = node.row.departmentType === "Top management";

  const managerChildren = isTopManagement
    ? node.children.filter(
        (child) => child.row.departmentType === "Manager",
      )
    : [];

  const regularChildren = isTopManagement
    ? node.children.filter(
        (child) => child.row.departmentType !== "Manager",
      )
    : node.children;

  const combinedChildCount = isTopManagement
    ? regularChildren.length + (managerChildren.length > 0 ? 1 : 0)
    : regularChildren.length;

  const childrenLayoutMode = getLevelLayoutMode(
    level + 1,
    combinedChildCount,
  );

  return (
    <Box
      component="li"
      sx={
        levelLayoutMode === "horizontal"
          ? treeItemSx
          : verticalTreeItemSx
      }
    >
      <DepartmentNodeCard
        department={node.row}
        level={level}
        layoutMode={levelLayoutMode}
        onEdit={onEdit}
      />

      {combinedChildCount > 0 ? (
        <Box
          component="ul"
          sx={
            childrenLayoutMode === "horizontal"
              ? childrenListSx
              : verticalChildrenListSx
          }
        >
          {regularChildren.map((child) => (
            <HierarchyBranch
              key={child.row.id}
              node={child}
              level={level + 1}
              siblingCount={combinedChildCount}
              onEdit={onEdit}
            />
          ))}

          {isTopManagement && managerChildren.length > 0 ? (
            <Box component="li" sx={managerGroupTreeItemSx}>
              <Box component="ul" sx={topManagementManagerChildrenSx}>
                {managerChildren.map((child) => (
                  <HierarchyBranch
                    key={child.row.id}
                    node={child}
                    level={level + 1}
                    siblingCount={managerChildren.length}
                    forceVertical
                    onEdit={onEdit}
                  />
                ))}
              </Box>
            </Box>
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}

type DepartmentNodeCardProps = {
  department: DepartmentEditTarget;
  level: number;
  visualLevel?: number;
  compact?: boolean;
  layoutMode: LayoutMode;
  onEdit: (department: DepartmentEditTarget) => void;
};

function DepartmentNodeCard({
  department,
  level,
  visualLevel,
  compact = false,
  layoutMode,
  onEdit,
}: DepartmentNodeCardProps) {
  const hierarchyPresentation = useContext(HierarchyPresentationContext);
  const color = getHierarchyColor(department.departmentType);
  const isLightText = color.text === "#ffffff";
  const typeLabel =
    hierarchyPresentation.typeLabels[department.departmentType] ??
    department.departmentType ??
    hierarchyPresentation.itemSingular;

  const englishName =
    department.departmentNameEnglish?.trim() || hierarchyPresentation.fallbackName;

  const arabicName =
    department.departmentNameArabic?.trim() ||
    hierarchyPresentation.fallbackSecondaryName;

  const displayLevel = visualLevel ?? level;
  const adaptiveCardSize = getAdaptiveCardSize(displayLevel);
  const cardWidth = compact
    ? adaptiveCardSize.width
    : level === 0
      ? 214
      : level === 1
        ? 178
        : 158;
  const cardMinHeight = compact
    ? adaptiveCardSize.height
    : level === 0
      ? 64
      : level === 1
        ? 62
        : 58;

  return (
    <Paper
      elevation={0}
      title={`${englishName} / ${arabicName}`}
      onDoubleClick={() => onEdit(department)}
      sx={{
        position: "relative",
        zIndex: 2,
        width: cardWidth,
        minHeight: cardMinHeight,
        mx: layoutMode === "horizontal" ? "auto" : 0,
        px: compact ? 0.78 : level === 0 ? 1.15 : 0.85,
        py: compact ? 0.55 : level === 0 ? 0.75 : 0.65,
        borderRadius: compact ? 1.1 : level === 0 ? 1.4 : 1.1,
        border: "1px solid",
        borderColor: color.border,
        bgcolor: color.background,
        backgroundImage: "none",
        color: color.text,
        boxShadow: "none",
        transition:
          "border-color 140ms ease, filter 140ms ease, outline-color 140ms ease",
        cursor: "default",
        overflow: "hidden",
        outline: "2px solid transparent",
        outlineOffset: 1,
        "&::before": {
          display: "none",
        },
        "&:hover": {
          transform: "none",
          boxShadow: "none",
          filter: "brightness(0.97)",
          outlineColor: "rgba(48, 73, 94, 0.16)",
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={0.5}
      >
        <Typography
          noWrap
          sx={{
            maxWidth: "calc(100% - 27px)",
            px: 0.65,
            py: 0.2,
            borderRadius: 0.9,
            bgcolor: isLightText
              ? "rgba(255,255,255,0.14)"
              : "rgba(255,255,255,0.24)",
            border: "1px solid rgba(255,255,255,0.22)",
            color: "inherit",
            fontSize: compact
              ? displayLevel === 0
                ? 7.8
                : 7.1
              : level === 0
                ? 8.5
                : 7.5,
            lineHeight: 1.2,
            fontWeight: 850,
            letterSpacing: "0.025em",
          }}
        >
          {typeLabel} · ID {department.id}
        </Typography>

        <Tooltip title={hierarchyPresentation.actionTooltip}>
          <IconButton
            size="small"
            onClick={(event) => {
              event.stopPropagation();
              onEdit(department);
            }}
            sx={{
              width: 23,
              height: 23,
              flex: "0 0 auto",
              color: "inherit",
              bgcolor: "rgba(255,255,255,0.12)",
              border: "1px solid rgba(255,255,255,0.24)",
              borderRadius: 1,
              boxShadow: "none",
              "&:hover": {
                bgcolor: "rgba(255,255,255,0.22)",
                boxShadow: "none",
              },
            }}
          >
            <EditRoundedIcon sx={{ fontSize: 13 }} />
          </IconButton>
        </Tooltip>
      </Stack>

      <Typography
        sx={{
          mt: compact ? 0.35 : level === 0 ? 0.55 : 0.45,
          px: 0.3,
          fontSize: compact
            ? displayLevel === 0
              ? 13
              : displayLevel === 1
                ? 10.5
                : 9.4
            : level === 0
              ? 15.5
              : level === 1
                ? 11.5
                : 10.25,
          lineHeight: 1.2,
          fontWeight: displayLevel === 0 ? 900 : 850,
          textAlign: "center",
          wordBreak: "break-word",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {englishName}
      </Typography>

      <Typography
        dir={hierarchyPresentation.secondaryDirection}
        sx={{
          mt: 0.25,
          px: 0.3,
          fontSize: compact
            ? displayLevel === 0
              ? 9.2
              : 8.2
            : level === 0
              ? 10.5
              : 9,
          lineHeight: 1.25,
          fontWeight: 600,
          textAlign: "center",
          wordBreak: "break-word",
          color: isLightText
            ? "rgba(255,255,255,0.91)"
            : "rgba(20, 40, 54, 0.86)",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {arabicName}
      </Typography>
    </Paper>
  );
}

const a3HeaderChipSx = {
  height: 25,
  color: "#496277",
  bgcolor: "#ffffff",
  border: "1px solid #d6e0e9",
  fontSize: 10,
  fontWeight: 800,
};

const adaptiveRootHorizontalListSx = {
  m: 0,
  p: 0,
  display: "flex",
  justifyContent: "center",
  alignItems: "flex-start",
  listStyle: "none",

  "& > li::before, & > li::after": {
    display: "none",
  },
};

const adaptiveRootVerticalListSx = {
  m: 0,
  p: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 1.5,
  listStyle: "none",
};

const adaptiveTreeItemSx = {
  position: "relative",
  listStyle: "none",
  textAlign: "center",
  px: 1.15,

  "&::before, &::after": {
    content: '""',
    position: "absolute",
    top: -ADAPTIVE_CONNECTOR_SIZE,
    right: "50%",
    width: "50%",
    height: ADAPTIVE_CONNECTOR_SIZE,
    borderTop: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },

  "&::after": {
    right: "auto",
    left: "50%",
    borderLeft: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },

  "&:only-child::before, &:only-child::after": {
    display: "none",
  },

  "&:first-of-type::before": {
    border: 0,
  },

  "&:first-of-type::after": {
    borderRadius: "8px 0 0 0",
  },

  "&:last-of-type::after": {
    border: 0,
  },

  "&:last-of-type::before": {
    borderRight: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
    borderRadius: "0 8px 0 0",
  },
};

const adaptiveChildrenHorizontalListSx = {
  position: "relative",
  display: "flex",
  justifyContent: "center",
  alignItems: "flex-start",
  listStyle: "none",
  m: 0,
  pt: `${ADAPTIVE_CONNECTOR_SIZE}px`,
  px: 0,

  "&::before": {
    content: '""',
    position: "absolute",
    top: 0,
    left: "50%",
    width: 0,
    height: ADAPTIVE_CONNECTOR_SIZE,
    borderLeft: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },

  "&::after": {
    content: '""',
    position: "absolute",
    top: -CONNECTOR_DOT_SIZE / 2,
    left: `calc(50% - ${CONNECTOR_DOT_SIZE / 2}px)`,
    width: CONNECTOR_DOT_SIZE,
    height: CONNECTOR_DOT_SIZE,
    borderRadius: "50%",
    bgcolor: CONNECTOR_COLOR,
  },
};

const adaptiveVerticalTreeItemSx = {
  position: "relative",
  listStyle: "none",
  textAlign: "left",
  px: 0,
};

const adaptiveChildrenVerticalListSx = {
  position: "relative",
  listStyle: "none",
  m: 0,
  mt: `${ADAPTIVE_CONNECTOR_SIZE}px`,
  ml: "50%",
  pl: 2.35,
  borderLeft: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,

  "&::before": {
    content: '""',
    position: "absolute",
    top: -ADAPTIVE_CONNECTOR_SIZE,
    left: `-${CONNECTOR_WIDTH}`,
    height: ADAPTIVE_CONNECTOR_SIZE,
    borderLeft: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },

  "&::after": {
    content: '""',
    position: "absolute",
    top: -CONNECTOR_DOT_SIZE / 2,
    left: `calc(-${CONNECTOR_DOT_SIZE / 2}px - 0.5px)`,
    width: CONNECTOR_DOT_SIZE,
    height: CONNECTOR_DOT_SIZE,
    borderRadius: "50%",
    bgcolor: CONNECTOR_COLOR,
  },

  "& > li": {
    position: "relative",
    mb: 1.15,
  },

  "& > li:last-of-type": {
    mb: 0,
  },

  "& > li::before": {
    content: '""',
    position: "absolute",
    top: 28,
    left: -19,
    width: 19,
    borderTop: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },

  "& > li::after": {
    content: '""',
    position: "absolute",
    top: 26,
    left: -22,
    width: CONNECTOR_DOT_SIZE,
    height: CONNECTOR_DOT_SIZE,
    borderRadius: "50%",
    bgcolor: CONNECTOR_COLOR,
  },
};

const toolbarButtonSx = {
  width: 29,
  height: 29,
  color: "#385a76",
  bgcolor: "#edf3f8",
  border: "1px solid #d5e1ec",
  "&:hover": {
    bgcolor: "#e1ebf4",
  },
};

const rootListSx = {
  m: 0,
  p: 0,
  display: "flex",
  justifyContent: "center",
  alignItems: "flex-start",
  listStyle: "none",
};

const treeItemSx = {
  position: "relative",
  listStyle: "none",
  textAlign: "center",
  px: 1.5,

  "&::before, &::after": {
    content: '""',
    position: "absolute",
    top: -24,
    right: "50%",
    width: "50%",
    height: 24,
    borderTop: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },

  "&::after": {
    right: "auto",
    left: "50%",
    borderLeft: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },

  "&:only-child::before, &:only-child::after": {
    display: "none",
  },

  "&:only-child": {
    pt: 0,
  },

  "&:first-of-type::before": {
    border: 0,
  },

  "&:first-of-type::after": {
    borderRadius: "8px 0 0 0",
  },

  "&:last-of-type::after": {
    border: 0,
  },

  "&:last-of-type::before": {
    borderRight: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
    borderRadius: "0 8px 0 0",
  },
};

const childrenListSx = {
  position: "relative",
  display: "flex",
  justifyContent: "center",
  alignItems: "flex-start",
  listStyle: "none",
  m: 0,
  pt: "24px",
  px: 0,

  "&::before": {
    content: '""',
    position: "absolute",
    top: 0,
    left: "50%",
    width: 0,
    height: 24,
    borderLeft: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },
};

const verticalTreeItemSx = {
  position: "relative",
  listStyle: "none",
  textAlign: "left",
  px: 0,
};

const verticalChildrenListSx = {
  position: "relative",
  listStyle: "none",
  m: 0,
  mt: 1.15,
  ml: 2.4,
  pl: 2,
  borderLeft: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,

  "& > li": {
    position: "relative",
    mb: 1.15,
  },

  "& > li:last-of-type": {
    mb: 0,
  },

  "& > li::before": {
    content: '""',
    position: "absolute",
    top: 42,
    left: -16,
    width: 16,
    borderTop: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },
};

const managerGroupTreeItemSx = {
  ...treeItemSx,
  px: 1.5,
  display: "flex",
  justifyContent: "center",
  alignItems: "flex-start",
  minWidth: 0,
};

const topManagementManagerChildrenSx = {
  position: "relative",
  listStyle: "none",
  m: 0,
  pt: "24px",
  pl: 2,
  borderLeft: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,

  "& > li": {
    position: "relative",
    mb: 1.1,
  },

  "& > li:last-of-type": {
    mb: 0,
  },

  "& > li::before": {
    content: '""',
    position: "absolute",
    top: 42,
    left: -16,
    width: 16,
    borderTop: `${CONNECTOR_WIDTH} solid ${CONNECTOR_COLOR}`,
  },
};
