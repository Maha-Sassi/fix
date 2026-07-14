import SettingsSuggestRoundedIcon from "@mui/icons-material/SettingsSuggestRounded";
import AccountBalanceRoundedIcon from "@mui/icons-material/AccountBalanceRounded";
import PeopleAltRoundedIcon from "@mui/icons-material/PeopleAltRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import LocationOnRoundedIcon from "@mui/icons-material/LocationOnRounded";
import BusinessRoundedIcon from "@mui/icons-material/BusinessRounded";
import ApartmentRoundedIcon from "@mui/icons-material/ApartmentRounded";
import GroupRoundedIcon from "@mui/icons-material/GroupRounded";
import type { Navigation } from "@toolpad/core/AppProvider";

export interface NavPermissionItem {
  path: string;
  permissions?: string[];
  requireAll?: boolean;
}

export const navPermissions: NavPermissionItem[] = [];

export const navigation: Navigation = [
  {
    segment: "setup",
    title: "Setup",
    icon: <SettingsSuggestRoundedIcon />,
    children: [
      {
        segment: "finance",
        title: "Finance",
        icon: <AccountBalanceRoundedIcon />
      },
      {
        segment: "hr",
        title: "HR",
        icon: <PeopleAltRoundedIcon />
      },
      {
        segment: "scm",
        title: "SCM",
        icon: <LocalShippingRoundedIcon />
      },
      {
        segment: "general",
        title: "General",
        icon: <TuneRoundedIcon />,
        children: [
          {
            segment: "location",
            title: "Location",
            icon: <LocationOnRoundedIcon />
          },
          {
            segment: "departments",
            title: "Departments",
            icon: <BusinessRoundedIcon />
          },
          {
            segment: "epsas",
            title: "EPSA's",
            icon: <ApartmentRoundedIcon />
          },
          {
            segment: "users",
            title: "Users",
            icon: <GroupRoundedIcon />
          }
        ]
      }
    ]
  }
];
