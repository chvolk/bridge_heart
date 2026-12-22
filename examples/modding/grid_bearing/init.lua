-- A read-only navigation aid for builders. Grid squares start at multiples
-- of 32 nodes. Floor division keeps the local offsets positive west of zero.
local function grid_axis(value)
    local node = math.floor(value + 0.5)
    local square = math.floor(node / 32)
    return square, node - square * 32
end

core.register_chatcommand("grid_bearing", {
    description = "Show your 32-node grid square and offsets along X and Z.",
    func = function(name)
        local player = core.get_player_by_name(name)
        if not player then
            return false, "Join the world to use this command."
        end
        local pos = player:get_pos()
        local x, dx = grid_axis(pos.x)
        local z, dz = grid_axis(pos.z)
        return true, string.format("Grid (%d, %d), offsets (%d, %d)", x, z, dx, dz)
    end,
})
