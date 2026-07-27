import AccountBalanceRoundedIcon from "@mui/icons-material/AccountBalanceRounded";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import ApartmentRoundedIcon from "@mui/icons-material/ApartmentRounded";
import AssessmentRoundedIcon from "@mui/icons-material/AssessmentRounded";
import BadgeRoundedIcon from "@mui/icons-material/BadgeRounded";
import BusinessCenterRoundedIcon from "@mui/icons-material/BusinessCenterRounded";
import BusinessRoundedIcon from "@mui/icons-material/BusinessRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import GroupRoundedIcon from "@mui/icons-material/GroupRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import LocationOnRoundedIcon from "@mui/icons-material/LocationOnRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import PeopleAltRoundedIcon from "@mui/icons-material/PeopleAltRounded";
import SettingsSuggestRoundedIcon from "@mui/icons-material/SettingsSuggestRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import WorkRoundedIcon from "@mui/icons-material/WorkRounded";
import type { Navigation } from "@toolpad/core/AppProvider";

export interface NavPermissionItem {
  path: string;
  permissions?: string[];
  requireAll?: boolean;
}

export const navPermissions: NavPermissionItem[] = [];

export const navigation: Navigation = [
  { segment: "setup", title: "Setup", icon: <SettingsSuggestRoundedIcon /> },
  { segment: "setup/finance", title: "Finance", icon: <AccountBalanceRoundedIcon /> },
  { segment: "setup/hr", title: "HR", icon: <PeopleAltRoundedIcon /> },
  { segment: "setup/scm", title: "SCM", icon: <LocalShippingRoundedIcon /> },
  {
    segment: "setup/general",
    title: "General",
    icon: <TuneRoundedIcon />,
    children: [
      { segment: "location", title: "Location", icon: <LocationOnRoundedIcon /> },
      { segment: "departments", title: "Departments", icon: <BusinessRoundedIcon /> },
      { segment: "epsas", title: "EPSA's", icon: <ApartmentRoundedIcon /> },
      { segment: "users", title: "Users", icon: <GroupRoundedIcon /> }
    ]
  },
  { kind: "header", title: "ELLABIB" },
  {
    segment: "ellabib/employees",
    title: "Employees",
    icon: <BusinessCenterRoundedIcon />,
    children: [
      { segment: "employees-list", title: "Employees List", icon: <BadgeRoundedIcon /> }
    ]
  },
  { segment: "ellabib/hr-dashboard", title: "HR Dashboard", icon: <DashboardRoundedIcon /> },
  { segment: "ellabib/reports", title: "Reports", icon: <AssessmentRoundedIcon /> },
  {
    segment: "ellabib/jobs",
    title: "Jobs",
    icon: <WorkRoundedIcon />,
    children: [
      { segment: "catalog", title: "Job Catalog", icon: <MenuBookRoundedIcon /> },
      { segment: "positions", title: "Positions", icon: <AccountTreeRoundedIcon /> }
    ]
  }
];
