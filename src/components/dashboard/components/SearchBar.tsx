import { Search, Printer, FoldVertical, UnfoldVertical } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchBarProps } from "../types/enrollmentTypes";

export const SearchBar = ({
  searchTerm,
  onSearchChange,
  onToggleAll,
  onPrint,
  allSectionsExpanded
}: SearchBarProps) => {
  return (
    <div className="no-print flex flex-col gap-3 md:flex-row md:items-center">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
        <Input
          type="search"
          aria-label="Buscar por nome, e-mail ou documento"
          placeholder="Buscar por nome ou documento"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10"
        />
      </div>
      <div className="grid grid-cols-2 gap-2 md:flex">
        <Button
          variant="outline"
          onClick={onToggleAll}
          className="flex items-center gap-2 px-2 md:px-4"
        >
          {allSectionsExpanded ? (
            <>
              <FoldVertical className="h-4 w-4" />
              Recolher tudo
            </>
          ) : (
            <>
              <UnfoldVertical className="h-4 w-4" />
              Abrir tudo
            </>
          )}
        </Button>
        <Button
          variant="outline"
          onClick={onPrint}
          className="flex items-center gap-2 px-2 md:px-4"
        >
          <Printer className="h-4 w-4" />
          Imprimir lista
        </Button>
      </div>
    </div>
  );
};
